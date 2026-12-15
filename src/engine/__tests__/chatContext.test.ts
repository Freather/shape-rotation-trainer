import { describe, expect, it } from 'vitest';
import { questionContext, questionId, sameOptions } from '../../features/chat/context';
import { generateQuestion, optionMark, type QType } from '../question';
import { generateOctaRuleSet } from '../rules';

describe('Claude에게 보내는 문제 설명', () => {
  for (let type = 1 as QType; type <= 22; type++)
    it(`유형 ${type}: 정답과 보기가 모두 들어간다`, () => {
      const q = generateQuestion({ type, level: 2, seed: 4000 + type });
      const t = questionContext(q);
      expect(t).toContain(questionId(q));
      expect(t).toMatch(new RegExp(`${optionMark(q.answer)} .*<- 정답`));
      expect(t.match(/<- 오답/g)?.length).toBe(q.options.length - 1);
      expect(t).not.toMatch(/undefined|NaN|\[object/);
      expect(t).toContain('서로 같은 보기 없음');
    });

  it('규칙이 있으면 규칙 내용도 넣는다', () => {
    const set = generateOctaRuleSet(2, 77);
    const q = generateQuestion({ type: 20, level: 2, seed: 5, ruleSet: set });
    const t = questionContext(q, set);
    for (const r of set.rules) expect(t).toContain(`[${r.id}] `);
  });

  it('같은 보기가 있으면 알려 준다', () => {
    const q = generateQuestion({ type: 4, level: 1, seed: 9 });
    const bad = { ...q, options: [q.options[0], q.options[0], ...q.options.slice(2)] };
    expect(sameOptions(bad)).toEqual(['①번과 ②번이 완전히 같음']);
  });
});
