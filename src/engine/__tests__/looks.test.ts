import { describe, expect, it } from 'vitest';
import { looksSame } from '../looks';
import { figureKey, generateQuestion, type QType } from '../question';

const TYPES = [1, 2, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22] as QType[];

describe('보기에 똑같아 보이는 그림이 없어야 한다', () => {
  for (const type of TYPES)
    it(`유형 ${type}`, () => {
      for (let seed = 1; seed <= 150; seed++) {
        const q = generateQuestion({ type, level: 1 + (seed % 5), seed: seed * 7717 + type });
        // 빠진 규칙 찾기는 규칙 수에 따라 보기가 셋부터
        expect(q.options.length, `seed ${seed}`).toBeGreaterThanOrEqual(type === 21 ? 3 : 5);
        expect(new Set(q.options.map((o) => figureKey(o.figure))).size).toBe(q.options.length);
        for (let i = 0; i < q.options.length; i++)
          for (let j = i + 1; j < q.options.length; j++)
            expect(looksSame(q.options[i].figure, q.options[j].figure), `seed ${seed}: ${i + 1}번과 ${j + 1}번`).toBe(false);
      }
    });

  it('별만 돌아간 그림은 같은 그림으로 본다', () => {
    const face = (symbol: string, rot: number) => ({ kind: 'face' as const, solidId: 'cube' as const, slot: 2, look: { symbol, rot, flip: false } });
    expect(looksSame(face('star', 0), face('star', 1))).toBe(true);
    expect(looksSame(face('heart', 0), face('heart', 1))).toBe(false);
  });
});
