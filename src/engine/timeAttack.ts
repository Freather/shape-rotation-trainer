// 60초 타임어택: 쉬운 문제를 제한 시간 안에 최대한 많이 맞히는 미니게임의 규칙 (순수 함수)
import type { QType } from './question';
import { makeRng } from './rng';

export const TA_DURATION_MS = 60_000;
/** 틀리면 남은 시간에서 깎는 시간 */
export const TA_PENALTY_MS = 3_000;
/** 연속 정답 보너스: 이만큼 연속이면 +1점 더 */
export const TA_STREAK_BONUS_EVERY = 5;

/** 빨리 풀 수 있는 유형만 (규칙 설명 페이지가 필요 없는 것) */
export const TA_TYPES: QType[] = [2, 4, 6, 13, 15];

/** n번째 문제의 유형·레벨. 10문제마다 레벨이 1씩 올라 최대 3 */
export function taQuestionParams(runSeed: number, index: number): { type: QType; level: number; seed: number } {
  const rng = makeRng((runSeed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
  return { type: rng.pick(TA_TYPES), level: Math.min(3, 1 + Math.floor(index / 10)), seed: rng.int(2 ** 31) };
}

export interface TaState {
  score: number;
  correct: number;
  total: number;
  streak: number;
  bestStreak: number;
  /** 지금까지 받은 시간 벌점 합 */
  penaltyMs: number;
}

export const TA_START: TaState = { score: 0, correct: 0, total: 0, streak: 0, bestStreak: 0, penaltyMs: 0 };

/** 한 문제 답한 뒤의 상태. 정답 +1점, 5연속마다 +1점 더 / 오답은 시간 -3초 */
export function taAnswer(s: TaState, correct: boolean): TaState {
  if (!correct) return { ...s, total: s.total + 1, streak: 0, penaltyMs: s.penaltyMs + TA_PENALTY_MS };
  const streak = s.streak + 1;
  const bonus = streak % TA_STREAK_BONUS_EVERY === 0 ? 1 : 0;
  return { ...s, score: s.score + 1 + bonus, correct: s.correct + 1, total: s.total + 1, streak, bestStreak: Math.max(s.bestStreak, streak) };
}

/** 남은 시간 (0 미만이면 0) */
export const taRemaining = (startedAt: number, now: number, s: TaState): number =>
  Math.max(0, TA_DURATION_MS - (now - startedAt) - s.penaltyMs);

export interface TaRun {
  ts: number;
  score: number;
  correct: number;
  total: number;
  bestStreak: number;
}

/** 점수에 따른 한 줄 평 */
export function taRank(score: number): { icon: string; name: string } {
  if (score >= 30) return { icon: '🏆', name: '전설' };
  if (score >= 20) return { icon: '🥇', name: '달인' };
  if (score >= 12) return { icon: '🥈', name: '숙련자' };
  if (score >= 6) return { icon: '🥉', name: '도전자' };
  return { icon: '🌱', name: '새싹' };
}
