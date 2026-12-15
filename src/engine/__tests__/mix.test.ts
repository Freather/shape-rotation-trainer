import { describe, expect, it } from 'vitest';
import { ALL_MIX_GROUPS, MIX_GROUPS, nextAutoLevel, nextMixSpec, type AutoLevel } from '../mix';
import { generateQuestion, type QType } from '../question';
import { makeRng } from '../rng';
import { buildRuleSet } from '../../store';

describe('종합 풀기', () => {
  it('고른 분야에서만 나오고, 같은 유형이 이어서 나오지 않는다', () => {
    const rng = makeRng(1);
    for (const groups of [['net'], ['apply'], ['net', 'plane'], ALL_MIX_GROUPS] as (typeof ALL_MIX_GROUPS)[]) {
      const allowed = MIX_GROUPS.filter((g) => groups.includes(g.id)).flatMap((g) => g.types);
      let prev: QType | null = null;
      for (let i = 0; i < 200; i++) {
        const s = nextMixSpec(groups, 3, prev, rng);
        expect(allowed).toContain(s.type);
        expect(s.type).not.toBe(prev);
        prev = s.type;
      }
    }
  });

  it('모두 고르면 모든 유형이 나온다', () => {
    const rng = makeRng(2);
    const seen = new Set<QType>();
    let prev: QType | null = null;
    for (let i = 0; i < 600; i++) {
      prev = nextMixSpec(ALL_MIX_GROUPS, 1, prev, rng).type;
      seen.add(prev);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual(MIX_GROUPS.flatMap((g) => g.types).sort((a, b) => a - b));
  });

  it('나오는 조합은 레벨 1~5에서 모두 문제가 만들어진다', () => {
    const rng = makeRng(3);
    let prev: QType | null = null;
    for (let i = 0; i < 300; i++) {
      const s = nextMixSpec(ALL_MIX_GROUPS, 1 + (i % 5), prev, rng);
      const seed = rng.int(2 ** 31);
      const ruleSet = s.ruleKind ? buildRuleSet({ kind: s.ruleKind, level: s.level, seed: rng.int(2 ** 31) }) : undefined;
      const q = generateQuestion({ type: s.type, level: s.level, seed, ruleSet });
      expect(q.type).toBe(s.type);
      expect(q.options[q.answer].tag).toBe('correct');
      prev = s.type;
    }
  });

  it('3연속 정답이면 레벨이 오르고, 2번 연속 막히면 내려간다', () => {
    const run = (a: AutoLevel, oks: boolean[]) => oks.reduce(nextAutoLevel, a);
    const s: AutoLevel = { level: 2, run: 0 };
    expect(run(s, [true, true]).level).toBe(2);
    expect(run(s, [true, true, true])).toEqual({ level: 3, run: 0 });
    expect(run(s, [false, false])).toEqual({ level: 1, run: 0 });
    expect(run(s, [true, true, false, true]).level).toBe(2);
    expect(run({ level: 1, run: 0 }, [false, false, false, false]).level).toBe(1);
    expect(run({ level: 5, run: 0 }, [true, true, true]).level).toBe(5);
  });
});
