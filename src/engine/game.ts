// 게이미피케이션: XP·레벨·콤보·배지·오늘의 퀘스트.
// 따로 저장하지 않고 풀이 기록(answers)에서 매번 계산한다 → 기록과 어긋날 일이 없고,
// 예전에 푼 문제도 그대로 XP로 인정된다. 렌더링과 분리된 순수 함수만 둔다.
import { dayKey, longestStreak } from './daily';
import { makeRng } from './rng';

/** 게임 계산에 필요한 풀이 기록 (store의 AnswerRecord와 호환) */
export interface GameAnswer {
  ts: number;
  type: number;
  level: number;
  correct: boolean;
  timeMs: number;
  mode: 'practice' | 'exam';
}

/** 오답노트 재도전 결과 (store의 WrongNote와 호환) */
export interface GameRetry {
  solvedOnRetry?: boolean;
}

// ---------------- XP ----------------

export const XP = {
  wrong: 2,
  base: 10,
  perLevel: 3,
  fast: 5, // 20초 안에 정답
  quick: 2, // 40초 안에 정답
  exam: 5,
  dailyGoal: 50,
  quest: 30,
  allQuests: 50,
} as const;

/** 이 시간보다 오래 쉬면 콤보가 끊긴다 */
export const COMBO_GAP_MS = 30 * 60 * 1000;
export const MAX_COMBO_MULT = 2;

/** 콤보 배수: 2연속부터 0.1씩, 최대 2배 */
export const comboMultiplier = (combo: number): number => Math.min(MAX_COMBO_MULT, 1 + 0.1 * Math.max(0, combo - 1));

/** 문제 하나에서 얻는 XP (combo = 이 문제를 포함한 연속 정답 수) */
export function answerXp(a: GameAnswer, combo: number): number {
  if (!a.correct) return XP.wrong;
  let xp = XP.base + XP.perLevel * Math.max(0, a.level - 1);
  if (a.timeMs <= 20000) xp += XP.fast;
  else if (a.timeMs <= 40000) xp += XP.quick;
  if (a.mode === 'exam') xp += XP.exam;
  return Math.round(xp * comboMultiplier(combo));
}

const sortByTs = (answers: readonly GameAnswer[]) => [...answers].sort((a, b) => a.ts - b.ts);

/** 기록 순서대로 각 문제의 콤보 수 (오답이면 0) */
export function combos(sorted: readonly GameAnswer[]): number[] {
  const out: number[] = [];
  let c = 0;
  let last = -Infinity;
  for (const a of sorted) {
    if (a.ts - last > COMBO_GAP_MS) c = 0;
    c = a.correct ? c + 1 : 0;
    out.push(c);
    last = a.ts;
  }
  return out;
}

/** 지금 이어지고 있는 콤보 (마지막 문제 뒤로 오래 쉬었으면 0) */
export function currentCombo(answers: readonly GameAnswer[], now = Date.now()): number {
  const sorted = sortByTs(answers);
  const last = sorted[sorted.length - 1];
  if (!last || now - last.ts > COMBO_GAP_MS) return 0;
  const c = combos(sorted);
  return c[c.length - 1];
}

// ---------------- 레벨 ----------------

/** n레벨 → n+1레벨에 필요한 XP */
export const xpToNext = (level: number): number => 100 + 50 * (level - 1);

/** n레벨이 되는 데 필요한 누적 XP (1레벨 = 0) */
export function xpForLevel(level: number): number {
  let sum = 0;
  for (let l = 1; l < level; l++) sum += xpToNext(l);
  return sum;
}

export interface LevelInfo {
  level: number;
  title: string;
  /** 이번 레벨에서 모은 XP */
  into: number;
  /** 이번 레벨에서 다음 레벨까지 필요한 XP */
  need: number;
}

export const TITLES: { from: number; title: string }[] = [
  { from: 1, title: '도형 새싹' },
  { from: 5, title: '회전 견습생' },
  { from: 10, title: '전개도 탐험가' },
  { from: 15, title: '입체 조각가' },
  { from: 20, title: '공간지각 달인' },
  { from: 30, title: '도형추리 마스터' },
];

export const titleFor = (level: number): string => [...TITLES].reverse().find((t) => level >= t.from)!.title;

export function levelInfo(totalXp: number): LevelInfo {
  let level = 1;
  let rest = Math.max(0, totalXp);
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  return { level, title: titleFor(level), into: rest, need: xpToNext(level) };
}

// ---------------- 오늘의 퀘스트 ----------------

export type QuestKind = 'solve' | 'correct' | 'combo' | 'net' | 'block' | 'plane' | 'fast' | 'hard' | 'exam';

export interface QuestDef {
  kind: QuestKind;
  title: string;
  target: number;
}

const NET_TYPES = [4, 5, 6, 7];
const BLOCK_TYPES = [12, 13, 14, 15, 16, 17, 18, 19];
const PLANE_TYPES = [8, 9];

export const QUEST_POOL: QuestDef[] = [
  { kind: 'solve', title: '문제 15개 풀기', target: 15 },
  { kind: 'correct', title: '정답 10개 맞히기', target: 10 },
  { kind: 'combo', title: '5연속 정답', target: 5 },
  { kind: 'net', title: '전개도 유형 정답 5개', target: 5 },
  { kind: 'block', title: '쌓기나무 유형 정답 5개', target: 5 },
  { kind: 'plane', title: '평면 도형 유형 정답 5개', target: 5 },
  { kind: 'fast', title: '30초 안에 정답 5개', target: 5 },
  { kind: 'hard', title: '레벨 3 이상 정답 5개', target: 5 },
  { kind: 'exam', title: '실전모드로 10문제 풀기', target: 10 },
];

/** 날짜 문자열 → 시드 (같은 날이면 누구나 같은 퀘스트) */
function daySeed(day: string): number {
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 그날의 퀘스트 3개 */
export function questsForDay(day: string): QuestDef[] {
  return makeRng(daySeed(day)).shuffle(QUEST_POOL).slice(0, 3);
}

/** 그날 풀이(시간순)로 퀘스트 진행도 계산 */
export function questProgress(q: QuestDef, dayAnswers: readonly GameAnswer[]): number {
  const ok = dayAnswers.filter((a) => a.correct);
  switch (q.kind) {
    case 'solve':
      return dayAnswers.length;
    case 'correct':
      return ok.length;
    case 'combo':
      return Math.max(0, ...combos(dayAnswers));
    case 'net':
      return ok.filter((a) => NET_TYPES.includes(a.type)).length;
    case 'block':
      return ok.filter((a) => BLOCK_TYPES.includes(a.type)).length;
    case 'plane':
      return ok.filter((a) => PLANE_TYPES.includes(a.type)).length;
    case 'fast':
      return ok.filter((a) => a.timeMs <= 30000).length;
    case 'hard':
      return ok.filter((a) => a.level >= 3).length;
    case 'exam':
      return dayAnswers.filter((a) => a.mode === 'exam').length;
  }
}

export interface QuestState extends QuestDef {
  progress: number;
  done: boolean;
}

export function dayQuests(day: string, dayAnswers: readonly GameAnswer[]): QuestState[] {
  return questsForDay(day).map((q) => {
    const progress = Math.min(q.target, questProgress(q, dayAnswers));
    return { ...q, progress, done: progress >= q.target };
  });
}

const questXp = (qs: QuestState[]) => {
  const n = qs.filter((q) => q.done).length;
  return n * XP.quest + (n === qs.length ? XP.allQuests : 0);
};

// ---------------- 배지 ----------------

export interface BadgeDef {
  id: string;
  icon: string;
  name: string;
  desc: string;
  target: number;
}

export interface BadgeState extends BadgeDef {
  progress: number;
  earned: boolean;
}

export const BADGES: BadgeDef[] = [
  { id: 'first', icon: '🌱', name: '첫걸음', desc: '처음으로 정답 맞히기', target: 1 },
  { id: 'correct50', icon: '🎯', name: '명사수', desc: '정답 50개', target: 50 },
  { id: 'correct200', icon: '🏹', name: '백발백중', desc: '정답 200개', target: 200 },
  { id: 'correct1000', icon: '👑', name: '천 개의 도형', desc: '정답 1000개', target: 1000 },
  { id: 'combo5', icon: '🔥', name: '불붙었다', desc: '5연속 정답', target: 5 },
  { id: 'combo10', icon: '⚡', name: '멈출 수 없어', desc: '10연속 정답', target: 10 },
  { id: 'combo20', icon: '🌟', name: '완벽한 흐름', desc: '20연속 정답', target: 20 },
  { id: 'streak3', icon: '📅', name: '사흘 연속', desc: '3일 연속 연습', target: 3 },
  { id: 'streak7', icon: '🗓️', name: '일주일 개근', desc: '7일 연속 연습', target: 7 },
  { id: 'streak30', icon: '🏆', name: '한 달의 습관', desc: '30일 연속 연습', target: 30 },
  { id: 'goal7', icon: '✅', name: '목표 달성가', desc: '하루 목표를 채운 날 7일', target: 7 },
  { id: 'speed', icon: '⏱️', name: '번개 손', desc: '10초 안에 정답 10개', target: 10 },
  { id: 'types', icon: '🧭', name: '팔방미인', desc: '서로 다른 유형 10가지에서 정답', target: 10 },
  { id: 'hard', icon: '💎', name: '고수의 길', desc: '레벨 5 문제 정답 20개', target: 20 },
  { id: 'exam', icon: '📝', name: '실전 감각', desc: '실전모드 정답 50개', target: 50 },
  { id: 'retry', icon: '🔁', name: '오답 정복', desc: '오답노트 재도전 성공 10개', target: 10 },
];

// ---------------- 전체 요약 ----------------

export interface GameSummary {
  totalXp: number;
  level: LevelInfo;
  combo: number;
  bestCombo: number;
  today: string;
  todayXp: number;
  quests: QuestState[];
  badges: BadgeState[];
}

export function gameSummary(
  answers: readonly GameAnswer[],
  opts: { dailyGoal: number; retries?: readonly GameRetry[]; now?: number },
): GameSummary {
  const now = opts.now ?? Date.now();
  const today = dayKey(now);
  const sorted = sortByTs(answers);
  const cs = combos(sorted);

  // 날짜별로 묶기 (시간순 유지)
  const byDay = new Map<string, GameAnswer[]>();
  let totalXp = 0;
  let todayXp = 0;
  sorted.forEach((a, i) => {
    const d = dayKey(a.ts);
    const list = byDay.get(d) ?? [];
    list.push(a);
    byDay.set(d, list);
    const xp = answerXp(a, cs[i]);
    totalXp += xp;
    if (d === today) todayXp += xp;
  });

  // 하루 목표 보너스 + 퀘스트 보상
  let goalDays = 0;
  for (const [d, list] of byDay) {
    let bonus = questXp(dayQuests(d, list));
    if (list.length >= opts.dailyGoal) {
      goalDays++;
      bonus += XP.dailyGoal;
    }
    totalXp += bonus;
    if (d === today) todayXp += bonus;
  }

  const ok = sorted.filter((a) => a.correct);
  const bestCombo = Math.max(0, ...cs);
  const days = new Set(byDay.keys());
  const progress: Record<string, number> = {
    first: ok.length,
    correct50: ok.length,
    correct200: ok.length,
    correct1000: ok.length,
    combo5: bestCombo,
    combo10: bestCombo,
    combo20: bestCombo,
    streak3: longestStreak(days),
    streak7: longestStreak(days),
    streak30: longestStreak(days),
    goal7: goalDays,
    speed: ok.filter((a) => a.timeMs <= 10000).length,
    types: new Set(ok.map((a) => a.type)).size,
    hard: ok.filter((a) => a.level >= 5).length,
    exam: ok.filter((a) => a.mode === 'exam').length,
    retry: (opts.retries ?? []).filter((r) => r.solvedOnRetry).length,
  };
  const badges = BADGES.map((b) => {
    const p = Math.min(b.target, progress[b.id] ?? 0);
    return { ...b, progress: p, earned: p >= b.target };
  });

  return {
    totalXp,
    level: levelInfo(totalXp),
    combo: currentCombo(sorted, now),
    bestCombo,
    today,
    todayXp,
    quests: dayQuests(today, byDay.get(today) ?? []),
    badges,
  };
}
