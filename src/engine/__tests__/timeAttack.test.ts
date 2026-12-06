import { describe, expect, it } from 'vitest';
import { generateQuestion } from '../question';
import { TA_DURATION_MS, TA_PENALTY_MS, TA_START, TA_TYPES, taAnswer, taQuestionParams, taRank, taRemaining } from '../timeAttack';

describe('타임어택', () => {
  it('정답 +1점, 5연속마다 +1점 더', () => {
    let s = TA_START;
    for (let i = 0; i < 5; i++) s = taAnswer(s, true);
    expect(s.score).toBe(6);
    expect(s.streak).toBe(5);
    s = taAnswer(s, false);
    expect(s).toMatchObject({ score: 6, streak: 0, bestStreak: 5, correct: 5, total: 6, penaltyMs: TA_PENALTY_MS });
  });
  it('남은 시간: 흐른 시간과 벌점을 빼고 0에서 멈춤', () => {
    const s = taAnswer(TA_START, false);
    expect(taRemaining(1000, 1000, TA_START)).toBe(TA_DURATION_MS);
    expect(taRemaining(1000, 11000, s)).toBe(TA_DURATION_MS - 10000 - TA_PENALTY_MS);
    expect(taRemaining(0, TA_DURATION_MS * 2, s)).toBe(0);
  });
  it('같은 판 같은 번호면 같은 문제, 레벨은 10문제마다 올라 3에서 멈춤', () => {
    expect(taQuestionParams(42, 3)).toEqual(taQuestionParams(42, 3));
    expect(taQuestionParams(42, 0).level).toBe(1);
    expect(taQuestionParams(42, 10).level).toBe(2);
    expect(taQuestionParams(42, 99).level).toBe(3);
    for (let i = 0; i < 30; i++) expect(TA_TYPES).toContain(taQuestionParams(7, i).type);
  });
  it('타임어택 유형은 레벨 1~3에서 모두 문제가 만들어진다', () => {
    for (const type of TA_TYPES)
      for (const level of [1, 2, 3])
        for (let seed = 1; seed <= 5; seed++) {
          const q = generateQuestion({ type, level, seed });
          expect(q.options.length).toBeGreaterThan(1);
          expect(q.answer).toBeGreaterThanOrEqual(0);
        }
  });
  it('점수 등급', () => {
    expect(taRank(0).name).toBe('새싹');
    expect(taRank(12).name).toBe('숙련자');
    expect(taRank(40).name).toBe('전설');
  });
});
