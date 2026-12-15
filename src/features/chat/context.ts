// Claude에게 보낼 문제 설명을 글로 만든다. 그림만 보내면 방향을 잘못 읽을 수 있어서, 프로그램이 아는 정확한 값(정답·규칙·풀이)을 같이 준다.
import { describeBlockOp } from '../../engine/blocks';
import { explainQuestion } from '../../engine/explain';
import { looksSame } from '../../engine/looks';
import { OCTA_NORMALS, describeOctaOp, type OctaPic } from '../../engine/octa';
import { MISTAKE_NAMES, QTYPE_NAMES, figureKey, optionMark, type Figure, type Question } from '../../engine/question';
import { RING_NAMES } from '../../engine/radial/model';
import { describeRadialOp } from '../../engine/radial/ops';
import { describeOp, type TextPart } from '../../engine/rotation';
import type { RuleSet } from '../../engine/rules';
import { SOLID_NAMES, getSolid, visibleSlots } from '../../engine/solids';
import { getSymbol } from '../../symbols/library';

const symName = (id: string) => `[${getSymbol(id).name}]`;
const text = (parts: TextPart[]) => parts.map((p) => (typeof p === 'string' ? p : symName(p.symbol))).join('');

const CUBE_SLOT: Record<number, string> = { 0: '윗면', 2: '앞면', 4: '오른쪽 면' };
/** 그림 정팔면체: 앞·뒤, 위·아래, 왼쪽·오른쪽 */
const octaFaceName = (i: number) => {
  const [x, y, z] = OCTA_NORMALS[i];
  return `${z > 0 ? '앞' : '뒤'} ${y > 0 ? '위' : '아래'} ${x > 0 ? '오른쪽' : '왼쪽'}`;
};
const octaUp = (p: OctaPic) => {
  const k = p.up.findIndex((v) => Math.abs(v) === 2);
  return k === 1 ? (p.up[1] > 0 ? '위 꼭짓점' : '아래 꼭짓점') : k === 0 ? (p.up[0] > 0 ? '오른쪽 꼭짓점' : '왼쪽 꼭짓점') : p.up[2] > 0 ? '앞 꼭짓점' : '뒤 꼭짓점';
};

/** 그림 하나를 글로 */
export function describeFigure(f: Figure): string {
  switch (f.kind) {
    case 'solid': {
      const solid = getSolid(f.look.solidId);
      const faces = visibleSlots(solid).map((s, i) => {
        const l = f.look.slots[s];
        const place = solid.id === 'cube' ? CUBE_SLOT[s] : `보이는 면 ${i + 1}`;
        return `${place} ${symName(l.symbol)} 방향 ${l.rot}${l.flip ? ' 좌우 뒤집힘' : ''}`;
      });
      return `${SOLID_NAMES[solid.id]}: ${faces.join(', ')}`;
    }
    case 'octa':
      return f.state.flatMap((x, i) => (x.pic ? [`${octaFaceName(i)} 면 ${x.pic.white ? '흰' : '검은'} ${symName(x.pic.symbol)} 위쪽이 ${octaUp(x.pic)} 쪽`] : [])).join(', ');
    case 'radial':
      return f.cells
        .map((ring, r) => `${RING_NAMES[r]}: ${ring.map((c) => `${c.fill ? '검은 칸' : '흰 칸'}${c.symbol ? ` ${symName(c.symbol)} ${Math.round(c.rot)}°` : ''}`).join(' / ')}`)
        .join('; ');
    case 'face':
      return `${symName(f.look.symbol)} 방향 ${f.look.rot}${f.look.flip ? ' 좌우 뒤집힘' : ''}`;
    case 'symbol':
      return symName(f.symbol);
    case 'text':
      return text(f.parts);
    case 'ox':
      return f.value ? 'O (될 수 있다)' : 'X (될 수 없다)';
    case 'blocks':
      return `쌓기나무 ${f.cells.length}개, 위치(오른쪽, 위, 앞): ${f.cells.map((c) => `(${c.join(',')})`).join(' ')}`;
    case 'grid':
      return `위에서부터 ${f.grid.map((row) => row.map((v) => (v ? '■' : '□')).join('')).join(' / ')}`;
    case 'net':
      return `${SOLID_NAMES[f.solidId]} 전개도 (그림 참고)`;
  }
}

function describeRules(set: RuleSet): string[] {
  switch (set.kind) {
    case 'solid':
      return set.rules.map((r) => `[${r.id}] ${text(describeOp(r.op))}`);
    case 'radial':
      return set.rules.map((r) => `[${r.id}] ${text(describeRadialOp(r.op))}`);
    case 'block':
      return set.rules.map((r) => `[${r.id}] ${text(describeBlockOp(r.op))}`);
    case 'octa':
      return set.rules.map((r) => `[${r.id}] ${text(describeOctaOp(r.op))}`);
  }
}

/** 보기 중에 서로 같은 것이 있는지 (데이터로, 그리고 눈으로 봤을 때) */
export function sameOptions(q: Question): string[] {
  const out: string[] = [];
  q.options.forEach((a, i) =>
    q.options.slice(i + 1).forEach((b, k) => {
      const pair = `${optionMark(i)}번과 ${optionMark(i + 1 + k)}번`;
      if (figureKey(a.figure) === figureKey(b.figure)) out.push(`${pair}이 완전히 같음`);
      else if (looksSame(a.figure, b.figure)) out.push(`${pair}은 값은 다르지만 눈으로는 같아 보임`);
    }),
  );
  return out;
}

/** 오류를 알릴 때 같은 문제를 다시 만들 수 있는 번호 */
export const questionId = (q: Question) => `유형 ${q.type} · 레벨 ${q.level} · 문제 ${q.seed}${q.setSeed === undefined ? '' : ` · 규칙 ${q.setSeed}`}${q.solidId ? ` · ${q.solidId}` : ''}`;

export function questionContext(q: Question, ruleSet?: RuleSet | null): string {
  const same = sameOptions(q);
  const lines = [
    `문제 번호: ${questionId(q)}`,
    `유형: ${QTYPE_NAMES[q.type]}`,
    `문제: ${q.prompt}`,
    ...q.stem.map((f) => `제시된 그림${'caption' in f && f.caption ? ` (${f.caption})` : ''}: ${describeFigure(f)}`),
    ...(q.stemOps ? q.stemOps.map((p, i) => `${i + 1}단계: ${text(p)}`) : []),
    ...(q.seq ? [`적용할 규칙 순서: ${q.seq.map((id) => (id === 0 ? '[?]' : `[${id}]`)).join(' → ')}`] : []),
    ...(ruleSet ? ['규칙 목록:', ...describeRules(ruleSet)] : []),
    '보기:',
    ...q.options.map((o, i) => `${optionMark(i)} ${describeFigure(o.figure)}${i === q.answer ? '  <- 정답' : `  <- 오답 (${MISTAKE_NAMES[o.tag]})`}`),
    `프로그램이 검사한 결과: ${same.length ? same.join(', ') : '서로 같은 보기 없음'}`,
  ];
  const key = explainQuestion(q, null).map(text);
  if (key.length) lines.push('풀이:', ...key.map((l) => `- ${l}`));
  return lines.join('\n');
}
