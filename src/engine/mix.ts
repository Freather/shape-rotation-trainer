// 종합 풀기: 시간 제한 없이 여러 유형을 섞어 계속 낸다. 유형 고르기와 난이도 조절 규칙 (순수 함수)
import type { QType } from './question';
import type { Rng } from './rng';

export type MixGroupId = 'solid' | 'net' | 'block' | 'apply' | 'plane';

/** 11(규칙 외우기)은 규칙을 화면에 띄워 주는 종합 풀기에서는 답이 보이므로 뺀다 */
export const MIX_GROUPS: { id: MixGroupId; title: string; types: QType[] }[] = [
  { id: 'solid', title: '입체 회전', types: [1, 2, 3, 10, 20] },
  { id: 'net', title: '전개도', types: [4, 5, 6, 7] },
  { id: 'block', title: '쌓기나무', types: [12, 13, 14, 15, 16, 17, 18, 19] },
  { id: 'apply', title: '규칙 응용', types: [21, 22] },
  { id: 'plane', title: '평면 도형', types: [8, 9] },
];
export const ALL_MIX_GROUPS: MixGroupId[] = MIX_GROUPS.map((g) => g.id);

export type MixRuleKind = 'solid' | 'radial' | 'block' | 'octa';
/** 규칙 카드가 필요한 유형과, 쓸 수 있는 규칙 종류 */
const RULE_KINDS: Partial<Record<QType, MixRuleKind[]>> = {
  1: ['solid'],
  8: ['radial'],
  12: ['block'],
  20: ['octa'],
  21: ['octa', 'radial', 'block'],
  22: ['octa', 'radial'],
};

export interface MixSpec {
  type: QType;
  level: number;
  ruleKind: MixRuleKind | null;
}

/**
 * 다음 문제의 유형·레벨. 분야를 먼저 고르고 그 안에서 유형을 고른다.
 * 분야는 유형 수만큼(최대 4) 자주 나와서, 큰 분야에 쏠리지도 작은 분야의 같은 유형이 자꾸 나오지도 않는다.
 * 바로 앞 문제와 같은 분야(분야가 하나면 같은 유형)는 피한다.
 */
export function nextMixSpec(groups: MixGroupId[], level: number, prev: QType | null, rng: Rng): MixSpec {
  const chosen = MIX_GROUPS.filter((g) => groups.includes(g.id));
  const pool = chosen.length ? chosen : MIX_GROUPS;
  const others = pool.filter((g) => prev === null || !g.types.includes(prev));
  const group = rng.pick((others.length ? others : pool).flatMap((g) => Array<typeof g>(Math.min(4, g.types.length)).fill(g)));
  const type = rng.pick(group.types.filter((t) => t !== prev));
  const kinds = RULE_KINDS[type];
  const ruleKind = kinds ? rng.pick(kinds) : null;
  const max = type === 8 || type === 9 || ruleKind === 'radial' ? 4 : 5;
  return { type, level: Math.max(1, Math.min(max, level)), ruleKind };
}

/** 자동 난이도: run > 0 은 연속 정답 수, run < 0 은 연속으로 틀리거나 건너뛴 수 */
export interface AutoLevel {
  level: number;
  run: number;
}
export const AUTO_UP = 3;
export const AUTO_DOWN = 2;

/** 3연속 정답이면 한 단계 올리고, 2번 연속 틀리거나 건너뛰면 한 단계 내린다 */
export function nextAutoLevel(a: AutoLevel, ok: boolean): AutoLevel {
  const run = ok ? Math.max(0, a.run) + 1 : Math.min(0, a.run) - 1;
  if (run >= AUTO_UP) return { level: Math.min(5, a.level + 1), run: 0 };
  if (run <= -AUTO_DOWN) return { level: Math.max(1, a.level - 1), run: 0 };
  return { level: a.level, run };
}
