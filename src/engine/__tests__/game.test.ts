import { describe, expect, it } from 'vitest';
import {
  BADGES,
  COMBO_GAP_MS,
  QUEST_POOL,
  XP,
  answerXp,
  comboMultiplier,
  combos,
  currentCombo,
  dayQuests,
  gameSummary,
  levelInfo,
  questProgress,
  questsForDay,
  titleFor,
  xpForLevel,
  xpToNext,
  type GameAnswer,
} from '../game';

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const ans = (p: Partial<GameAnswer> = {}): GameAnswer => ({ ts: at(2026, 12, 6), type: 1, level: 1, correct: true, timeMs: 60000, mode: 'practice', ...p });
/** 1분 간격으로 이어 푼 문제들 */
const run = (flags: boolean[], start = at(2026, 12, 6, 9), extra: Partial<GameAnswer> = {}) =>
  flags.map((correct, i) => ans({ ts: start + i * 60000, correct, ...extra }));

describe('XP', () => {
  it('오답은 참여 점수만', () => {
    expect(answerXp(ans({ correct: false, timeMs: 1000 }), 0)).toBe(XP.wrong);
  });
  it('정답: 기본 + 레벨 + 속도 + 실전', () => {
    expect(answerXp(ans(), 1)).toBe(10);
    expect(answerXp(ans({ level: 3 }), 1)).toBe(16);
    expect(answerXp(ans({ timeMs: 15000 }), 1)).toBe(15);
    expect(answerXp(ans({ timeMs: 35000 }), 1)).toBe(12);
    expect(answerXp(ans({ mode: 'exam' }), 1)).toBe(15);
  });
  it('콤보 배수는 0.1씩 오르고 2배에서 멈춤', () => {
    expect(comboMultiplier(1)).toBe(1);
    expect(comboMultiplier(3)).toBeCloseTo(1.2);
    expect(comboMultiplier(11)).toBe(2);
    expect(comboMultiplier(50)).toBe(2);
    expect(answerXp(ans(), 6)).toBe(15);
  });
});

describe('콤보', () => {
  it('오답이면 끊기고 다시 센다', () => {
    expect(combos(run([true, true, false, true]))).toEqual([1, 2, 0, 1]);
  });
  it('30분 넘게 쉬면 끊긴다', () => {
    const a = ans({ ts: at(2026, 12, 6, 9) });
    const b = ans({ ts: a.ts + COMBO_GAP_MS + 1 });
    expect(combos([a, b])).toEqual([1, 1]);
  });
  it('지금 콤보: 마지막 풀이 뒤로 오래 쉬면 0', () => {
    const list = run([true, true, true]);
    const last = list[2].ts;
    expect(currentCombo(list, last + 1000)).toBe(3);
    expect(currentCombo(list, last + COMBO_GAP_MS + 1)).toBe(0);
    expect(currentCombo([], last)).toBe(0);
  });
  it('기록 순서가 섞여 있어도 시간순으로 센다', () => {
    const list = run([true, true, true]);
    expect(currentCombo([list[2], list[0], list[1]], list[2].ts)).toBe(3);
  });
});

describe('레벨', () => {
  it('레벨마다 필요한 XP가 50씩 늘어난다', () => {
    expect(xpToNext(1)).toBe(100);
    expect(xpToNext(2)).toBe(150);
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(3)).toBe(250);
  });
  it('누적 XP → 레벨과 진행도', () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, into: 0, need: 100 });
    expect(levelInfo(99)).toMatchObject({ level: 1, into: 99 });
    expect(levelInfo(100)).toMatchObject({ level: 2, into: 0, need: 150 });
    expect(levelInfo(260)).toMatchObject({ level: 3, into: 10, need: 200 });
    for (const lv of [1, 4, 9, 17, 25]) expect(levelInfo(xpForLevel(lv)).level).toBe(lv);
  });
  it('칭호', () => {
    expect(titleFor(1)).toBe('도형 새싹');
    expect(titleFor(5)).toBe('회전 견습생');
    expect(titleFor(42)).toBe('도형추리 마스터');
  });
});

describe('오늘의 퀘스트', () => {
  it('같은 날이면 항상 같은 3개, 서로 다름', () => {
    const a = questsForDay('2026-12-06');
    expect(a).toHaveLength(3);
    expect(questsForDay('2026-12-06')).toEqual(a);
    expect(new Set(a.map((q) => q.kind)).size).toBe(3);
  });
  it('날짜가 바뀌면 다른 조합도 나온다', () => {
    const keys = new Set(Array.from({ length: 20 }, (_, i) => questsForDay(`2026-12-${String(i + 1).padStart(2, '0')}`).map((q) => q.kind).join()));
    expect(keys.size).toBeGreaterThan(5);
  });
  it('진행도는 목표에서 멈추고, 달성 여부를 알려 준다', () => {
    // 전개도·쌓기나무·평면 유형을 번갈아 40문제, 모두 빠르게 맞힘 → 어떤 퀘스트든 채운다
    const list = run(Array(40).fill(true), at(2026, 12, 6, 9), { level: 3, timeMs: 5000, mode: 'exam' }).map((a, i) => ({ ...a, type: [4, 12, 8][i % 3] }));
    for (let d = 1; d <= 20; d++) {
      for (const q of dayQuests(`2026-12-${String(d).padStart(2, '0')}`, list)) {
        expect(q.done).toBe(true);
        expect(q.progress).toBe(q.target);
      }
    }
    const qs = dayQuests('2026-12-06', list);
    for (const q of qs) {
      expect(q.done).toBe(true);
      expect(q.progress).toBe(q.target);
    }
    expect(dayQuests('2026-12-06', []).every((q) => !q.done && q.progress === 0)).toBe(true);
  });
  it('퀘스트 종류별로 맞는 문제만 센다', () => {
    const list = [
      ans({ ts: 1, type: 4 }), // 전개도
      ans({ ts: 2, type: 13 }), // 쌓기나무
      ans({ ts: 3, type: 8, level: 3 }), // 평면, 레벨 3
      ans({ ts: 4, type: 1, timeMs: 10000, mode: 'exam' }),
      ans({ ts: 5, type: 4, correct: false }),
    ];
    const got = Object.fromEntries(QUEST_POOL.map((q) => [q.kind, questProgress(q, list)]));
    expect(got).toEqual({ solve: 5, correct: 4, combo: 4, net: 1, block: 1, plane: 1, fast: 1, hard: 1, exam: 1 });
  });
});

describe('전체 요약', () => {
  it('기록이 없으면 1레벨, 배지 없음', () => {
    const s = gameSummary([], { dailyGoal: 20, now: at(2026, 12, 6) });
    expect(s.totalXp).toBe(0);
    expect(s.level.level).toBe(1);
    expect(s.badges.every((b) => !b.earned)).toBe(true);
    expect(s.quests).toHaveLength(3);
  });
  it('하루 목표를 채우면 보너스', () => {
    const list = run([true, true], at(2026, 12, 6, 9));
    const lo = gameSummary(list, { dailyGoal: 3, now: at(2026, 12, 6, 23) }).totalXp;
    const hi = gameSummary(list, { dailyGoal: 2, now: at(2026, 12, 6, 23) }).totalXp;
    expect(hi - lo).toBe(XP.dailyGoal);
  });
  it('오늘 XP는 오늘 푼 것만', () => {
    const list = [...run([true], at(2026, 12, 5, 9)), ...run([true], at(2026, 12, 6, 9))];
    const s = gameSummary(list, { dailyGoal: 99, now: at(2026, 12, 6, 23) });
    expect(s.todayXp).toBeGreaterThan(0);
    expect(s.todayXp).toBeLessThan(s.totalXp);
  });
  it('배지: 콤보·정답 수·연속 일수·재도전', () => {
    const days = [1, 2, 3].flatMap((d) => run(Array(5).fill(true), at(2026, 12, d, 9)));
    const s = gameSummary(days, { dailyGoal: 99, retries: Array(10).fill({ solvedOnRetry: true }), now: at(2026, 12, 3, 23) });
    const earned = new Set(s.badges.filter((b) => b.earned).map((b) => b.id));
    expect(earned.has('first')).toBe(true);
    expect(earned.has('combo5')).toBe(true);
    expect(earned.has('combo10')).toBe(false); // 날이 바뀌며 30분 넘게 쉬어서 끊김
    expect(earned.has('streak3')).toBe(true);
    expect(earned.has('retry')).toBe(true);
    expect(s.bestCombo).toBe(5);
  });
  it('배지 진행도는 목표를 넘지 않는다', () => {
    const s = gameSummary(run(Array(30).fill(true)), { dailyGoal: 99, now: at(2026, 12, 6, 23) });
    for (const b of s.badges) expect(b.progress).toBeLessThanOrEqual(b.target);
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
  });
  it('XP는 기록이 늘면 줄지 않는다', () => {
    const list = run([true, false, true, true, false, true, true, true]);
    let prev = 0;
    for (let i = 1; i <= list.length; i++) {
      const x = gameSummary(list.slice(0, i), { dailyGoal: 20, now: at(2026, 12, 6, 23) }).totalXp;
      expect(x).toBeGreaterThan(prev);
      prev = x;
    }
  });
});
