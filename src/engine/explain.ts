// 핵심 풀이: 입체·전개도 문제에서 "왜 이게 답인지"를 문장으로 만든다.
// - 마주보는 면 쌍
// - 앞쪽 꼭짓점에 모인 면들이 바깥에서 볼 때 시계방향으로 어떤 순서인지
// - (정육면체) 그림의 위쪽이 어느 이웃 면 쪽을 향하는지
// - 단계마다 앞·위·오른쪽에 오는 면
// - 오답 보기마다 어디가 틀렸는지
import { QUAT_IDENTITY, cross, dot, normalize, rotateAround, scale, sub } from './math';
import { describeOp, symmetryGroup, type RotationOp, type TextPart } from './rotation';
import { CAMERA_DIR, adjacentFaces, getSolid, oppositeFace, visibleSlots, type Solid, type SolidId } from './solids';
import { applyOps, lookOf, slots, stateHistory, type Labeling, type Look, type SolidState } from './state';
import type { Question } from './question';

const MARKS = ['①', '②', '③', '④', '⑤'];
const mark = (i: number) => MARKS[i] ?? `${i + 1}`;
const sym = (s: string): TextPart => ({ symbol: s });

/** 꼭짓점 v에 모이는 면들을 바깥에서 볼 때 시계방향 순서로 (면 번호 = 슬롯 번호) */
export function aroundVertexCW(solid: Solid, v: number): number[] {
  const n = normalize(solid.vertices[v]);
  const faces = solid.vertexFaces[v];
  const proj = (f: number) => {
    const c = solid.faces[f].center;
    return sub(c, scale(n, dot(c, n)));
  };
  const ref = proj(faces[0]);
  const ang = (f: number) => {
    const d = proj(f);
    return Math.atan2(dot(cross(ref, d), n), dot(ref, d));
  };
  // 바깥(+n)에서 보면 각이 줄어드는 쪽이 시계방향
  return [...faces].sort((a, b) => ang(b) - ang(a));
}

/** 기본 시점에서 가장 앞에 있는 꼭짓점 */
export function frontVertex(solid: Solid): number {
  let best = 0;
  solid.vertices.forEach((v, i) => {
    if (dot(v, CAMERA_DIR) > dot(solid.vertices[best], CAMERA_DIR)) best = i;
  });
  return best;
}

/**
 * 그림 방향을 이웃 면으로 말하기.
 * 정육면체: 그림 위쪽이 향하는 이웃 면. 그 밖의 입체: 그림 위쪽이 꼭짓점을 향하므로, 그림 아래 변에 맞닿은 이웃 면.
 */
export function upNeighbor(solid: Solid, f: number, rot: number): number | null {
  const sign = solid.id === 'cube' ? 1 : -1;
  const face = solid.faces[f];
  const up = rotateAround(face.upRef, face.normal, (rot * 2 * Math.PI) / solid.sides);
  let best: number | null = null;
  let bestDot = -Infinity;
  for (const g of solid.faces) {
    if (!adjacentFaces(solid, f, g.id)) continue;
    const d = sign * dot(sub(g.center, face.center), up);
    if (d > bestDot) {
      bestDot = d;
      best = g.id;
    }
  }
  return best;
}

const faceOf = (lab: Labeling, s: string) => lab.findIndex((l) => l.symbol === s);

/** 같은 원형 순서인지 (시작점만 다름) */
function sameCycle(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  if (!a.length) return true;
  const k = b.indexOf(a[0]);
  return k >= 0 && a.every((x, i) => b[(k + i) % b.length] === x);
}

function cycleText(c: string[]): TextPart[] {
  return c.flatMap((s, i) => (i ? [' → ', sym(s)] : [sym(s)]));
}

function listText(c: string[], sep = '·'): TextPart[] {
  return c.flatMap((s, i) => (i ? [sep, sym(s)] : [sym(s)]));
}

/** 그림(Look)의 앞쪽 꼭짓점에서 보이는 면들의 시계방향 순서 (위쪽 면부터) */
function lookCorner(look: Look): { slots: number[]; symbols: string[] } {
  const solid = getSolid(look.solidId);
  const vis = new Set(visibleSlots(solid));
  let cyc = aroundVertexCW(solid, frontVertex(solid)).filter((s) => vis.has(s));
  // 가장 위에 있는 면부터 읽는다
  const top = cyc.reduce((b, s) => (solid.faces[s].center[1] > solid.faces[b].center[1] ? s : b), cyc[0]);
  const k = cyc.indexOf(top);
  cyc = [...cyc.slice(k), ...cyc.slice(0, k)];
  return { slots: cyc, symbols: cyc.map((s) => look.slots[s].symbol) };
}

/** 라벨(전개도)에서 이 기호들이 모이는 꼭짓점의 시계방향 순서 (주어진 기호만) */
function labelCorner(solidId: SolidId, lab: Labeling, symbols: string[]): string[] | null {
  const solid = getSolid(solidId);
  const faces = symbols.map((s) => faceOf(lab, s));
  if (faces.some((f) => f < 0)) return null;
  const v = solid.vertexFaces.findIndex((fs) => faces.every((f) => fs.includes(f)));
  if (v < 0) return null;
  return aroundVertexCW(solid, v)
    .map((f) => lab[f].symbol)
    .filter((s) => symbols.includes(s));
}

export function oppositeLine(solidId: SolidId, lab: Labeling): TextPart[] | null {
  const solid = getSolid(solidId);
  const seen = new Set<number>();
  const parts: TextPart[] = [];
  for (const f of solid.faces) {
    const o = oppositeFace(solid, f.id);
    if (o === null || seen.has(f.id)) continue;
    seen.add(f.id);
    seen.add(o);
    if (parts.length) parts.push('  ');
    parts.push(sym(lab[f.id].symbol), '↔', sym(lab[o].symbol));
  }
  if (!parts.length) return null;
  return ['마주보는 면 (접으면 서로 반대편, 한 그림에 같이 붙어 보일 수 없음): ', ...parts];
}

/** 정육면체: 보이는 면마다 그림 위쪽이 향하는 이웃 면 */
function orientationLine(look: Look, onlySlots?: number[]): TextPart[] | null {
  const solid = getSolid(look.solidId);
  const cube = solid.id === 'cube';
  const parts: TextPart[] = [];
  for (const s of onlySlots ?? lookCorner(look).slots) {
    const n = upNeighbor(solid, s, look.slots[s].rot);
    if (n === null) continue;
    if (parts.length) parts.push(',  ');
    parts.push(sym(look.slots[s].symbol), cube ? ' 위쪽 → ' : ' 아래 변 → ', sym(look.slots[n].symbol), cube ? ' 쪽' : '');
  }
  return parts.length ? [cube ? '그림 방향 (그림 윗부분이 향하는 면): ' : '그림 방향 (그림 아래 변에 맞닿는 면): ', ...parts] : null;
}

/** 라벨에서 면 f의 그림 위쪽이 향하는 이웃 면 기호 */
function labelUpSymbol(solidId: SolidId, lab: Labeling, f: number): string | null {
  const n = upNeighbor(getSolid(solidId), f, lab[f].rot);
  return n === null ? null : lab[n].symbol;
}

/** 이 그림이 전개도(라벨)로 만들 수 있는 모습인지 따져서, 틀린 곳을 문장으로. 맞으면 null */
export function lookProblem(look: Look, lab: Labeling): TextPart[] | null {
  const solidId = look.solidId;
  const solid = getSolid(solidId);
  const vis = visibleSlots(solid);
  // 1) 붙어 보이는 두 면이 실제로는 마주보거나 떨어져 있음
  for (const a of vis)
    for (const b of vis) {
      if (a >= b || !adjacentFaces(solid, a, b)) continue;
      const A = look.slots[a].symbol;
      const B = look.slots[b].symbol;
      const fa = faceOf(lab, A);
      const fb = faceOf(lab, B);
      if (fa < 0 || fb < 0) continue;
      if (oppositeFace(solid, fa) === fb) return [sym(A), '와 ', sym(B), '는 마주보는 면이라 이렇게 붙어 보일 수 없어요.'];
      if (!adjacentFaces(solid, fa, fb)) return [sym(A), '와 ', sym(B), '는 접어도 서로 붙지 않는 면이에요.'];
    }
  // 2) 꼭짓점을 도는 순서
  const corner = lookCorner(look);
  const truth = labelCorner(solidId, lab, corner.symbols);
  if (!truth) return [...listText(corner.symbols), ' 면은 한 꼭짓점에 같이 모이지 않아요.'];
  if (!sameCycle(corner.symbols, truth)) {
    const k = truth.indexOf(corner.symbols[0]);
    const t = [...truth.slice(k), ...truth.slice(0, k)];
    return ['이 보기는 시계방향으로 ', ...cycleText(corner.symbols), '인데, 전개도를 접으면 ', ...cycleText(t), ' 순서예요. 도는 방향이 반대라 만들 수 없어요.'];
  }
  // 3) 그림 방향: 보이는 면이 모두 맞는 자세를 찾아 방향이 다른 면을 짚는다
  let bestDiff: number[] | null = null;
  let bestLook: Look | null = null;
  for (const g of symmetryGroup(solidId)) {
    const t = lookOf({ solidId, q: g, mirrored: false }, lab);
    if (!vis.every((s) => t.slots[s].symbol === look.slots[s].symbol)) continue;
    const diff = vis.filter((s) => t.slots[s].rot !== look.slots[s].rot || t.slots[s].flip !== look.slots[s].flip);
    if (!bestDiff || diff.length < bestDiff.length) {
      bestDiff = diff;
      bestLook = t;
    }
  }
  if (bestDiff && bestLook && bestDiff.length) {
    const s = bestDiff[0];
    const A = look.slots[s].symbol;
    if (bestLook.slots[s].rot === look.slots[s].rot) return [sym(A), ' 그림의 좌우가 뒤집혀 있어요.'];
    const want = upNeighbor(solid, s, bestLook.slots[s].rot);
    const got = upNeighbor(solid, s, look.slots[s].rot);
    if (want !== null && got !== null)
      return solid.id === 'cube'
        ? [sym(A), ' 그림 방향이 틀렸어요. ', sym(A), '의 위쪽은 ', sym(bestLook.slots[want].symbol), ' 쪽을 향해야 하는데 이 보기는 ', sym(look.slots[got].symbol), ' 쪽을 향해요.']
        : [sym(A), ' 그림 방향이 틀렸어요. ', sym(A), '의 아래 변은 ', sym(bestLook.slots[want].symbol), '와 맞닿아야 하는데 이 보기는 ', sym(look.slots[got].symbol), '와 맞닿아 있어요.'];
    return [sym(A), ' 그림이 놓인 방향이 전개도와 달라요.'];
  }
  return null;
}

/** 전개도 보기(라벨)가 정답 라벨과 어디가 다른지 */
function labelProblem(solidId: SolidId, opt: Labeling, truth: Labeling, view: Look): TextPart[] {
  const solid = getSolid(solidId);
  // 마주보는 짝이 다름
  for (const f of solid.faces) {
    const o = oppositeFace(solid, f.id);
    if (o === null) continue;
    const A = opt[f.id].symbol;
    const B = opt[o].symbol;
    const fa = faceOf(truth, A);
    if (fa >= 0 && truth[oppositeFace(solid, fa)!].symbol !== B)
      return ['이 전개도는 접으면 ', sym(A), '와 ', sym(B), '가 마주봐요. 실제로 ', sym(A), '의 맞은편은 ', sym(truth[oppositeFace(solid, fa)!].symbol), '예요.'];
  }
  // 꼭짓점 순서
  const c = lookCorner(view).symbols;
  const t = labelCorner(solidId, opt, c);
  if (t && !sameCycle(c, t)) {
    const k = t.indexOf(c[0]);
    return ['이 전개도를 접으면 ', ...cycleText([...t.slice(k), ...t.slice(0, k)]), ' 순서로 모여서, (가)의 ', ...cycleText(c), '와 도는 방향이 반대예요.'];
  }
  if (!t) return [...listText(c), ' 면이 한 꼭짓점에 모이지 않아요.'];
  // 그림 방향
  for (const f of solid.faces) {
    const A = opt[f.id].symbol;
    const tf = faceOf(truth, A);
    if (tf < 0) continue;
    const want = labelUpSymbol(solidId, truth, tf);
    const got = labelUpSymbol(solidId, opt, f.id);
    if (want && got && want !== got)
      return solid.id === 'cube'
        ? [sym(A), ' 그림 위쪽이 ', sym(got), ' 쪽을 향하는데, 실제로는 ', sym(want), ' 쪽을 향해야 해요.']
        : [sym(A), ' 그림 아래 변이 ', sym(got), '와 맞닿는데, 실제로는 ', sym(want), '와 맞닿아야 해요.'];
    if (opt[f.id].flip !== truth[tf].flip) return [sym(A), ' 그림의 좌우가 뒤집혀 있어요.'];
  }
  return ['한 면의 그림 방향이 (가)·(나)와 맞지 않아요.'];
}

/** 정답 그림 설명: 꼭짓점 순서 + (정육면체) 그림 방향 */
function cornerLines(look: Look, head: TextPart[]): TextPart[][] {
  const c = lookCorner(look);
  const out: TextPart[][] = [
    [...head, '보이는 면 ', ...listText(c.symbols), '가 모인 꼭짓점을 바깥에서 보면 시계방향으로 ', ...cycleText(c.symbols), ' 순서예요.'],
  ];
  const o = orientationLine(look);
  if (o) out.push(o);
  return out;
}

const CUBE_POS: [number, string][] = [
  [2, '앞'],
  [0, '위'],
  [4, '오른쪽'],
];

/** 단계별로 앞·위·오른쪽(정육면체) 또는 정면(다른 입체)에 오는 면 */
function trackLines(initial: SolidState, ops: RotationOp[], labels: string[], lab: Labeling, startLabel: string): TextPart[][] {
  const hist = stateHistory(initial, ops, lab);
  const pos: [number, string][] = initial.solidId === 'cube' ? CUBE_POS : [[0, '정면']];
  const where = (s: SolidState): TextPart[] => {
    const info = slots(s);
    return pos.flatMap(([slot, name], i) => [...(i ? [' · '] : []), `${name} `, sym(lab[info[slot].face].symbol)]);
  };
  return hist.map((s, i) =>
    i === 0 ? [`${startLabel}: `, ...where(s)] : [`${labels[i - 1] ?? `${i}단계`} `, ...describeOp(ops[i - 1]), ' → ', ...where(s)],
  );
}

function wrongLookLines(q: Question, lab: Labeling, selected: number | null): TextPart[][] {
  const out: TextPart[][] = [];
  const order = q.options.map((_, i) => i).sort((a, b) => (a === selected ? -1 : b === selected ? 1 : a - b));
  for (const i of order) {
    if (i === q.answer) continue;
    const f = q.options[i].figure;
    if (f.kind !== 'solid') continue;
    const p = lookProblem(f.look, lab);
    if (p) out.push([`${mark(i)}${i === selected ? '(고른 답)' : ''} ✗ `, ...p]);
  }
  return out;
}

/** 문제의 핵심 풀이 문장들. 입체·전개도 문제가 아니면 빈 배열 */
export function explainQuestion(q: Question, selected: number | null = null): TextPart[][] {
  try {
    return explain(q, selected);
  } catch {
    return [];
  }
}

function explain(q: Question, selected: number | null): TextPart[][] {
  const sol = q.solution;
  if (sol.kind !== 'solid' && sol.kind !== 'fold') return [];
  const { solidId, labeling: lab } = sol;
  const lines: TextPart[][] = [];
  const opp = oppositeLine(solidId, lab);
  const ansFig = q.options[q.answer]?.figure;
  const ansHead: TextPart[] = [`정답 ${mark(q.answer)} ✓ `];

  switch (q.type) {
    case 4: {
      if (opp) lines.push(opp);
      if (ansFig?.kind === 'solid') lines.push(...cornerLines(ansFig.look, [...ansHead, '전개도를 접으면 ']));
      lines.push(...wrongLookLines(q, lab, selected));
      break;
    }
    case 5: {
      if (opp) lines.push(opp);
      const v1 = q.stem[0];
      const v2 = q.stem[1];
      if (v1?.kind === 'solid') lines.push(...cornerLines(v1.look, ['(가): ']));
      if (v2?.kind === 'solid') lines.push(...cornerLines(v2.look, ['(나): ']));
      lines.push([...ansHead, '이 전개도를 접으면 마주보는 면, 꼭짓점 순서, 그림 방향이 (가)·(나)와 모두 같아요.']);
      if (v1?.kind === 'solid') {
        const order = q.options.map((_, i) => i).sort((a, b) => (a === selected ? -1 : b === selected ? 1 : a - b));
        for (const i of order) {
          const f = q.options[i].figure;
          if (i === q.answer || f.kind !== 'net') continue;
          lines.push([`${mark(i)}${i === selected ? '(고른 답)' : ''} ✗ `, ...labelProblem(solidId, f.labeling, lab, v1.look)]);
        }
      }
      break;
    }
    case 6: {
      const [f, o] = sol.kind === 'fold' && sol.highlight ? sol.highlight : [];
      if (f === undefined || o === undefined) break;
      const solid = getSolid(solidId);
      const touching = solid.faces.filter((g) => g.id !== f && solid.vertexFaces.some((vs) => vs.includes(f) && vs.includes(g.id))).map((g) => lab[g.id].symbol);
      lines.push([
        '굵은 면 ',
        sym(lab[f].symbol),
        '을 접었을 때 맞닿는(모서리나 꼭짓점이 닿는) 면: ',
        ...listText(touching, ', '),
        '. 이 면들을 빼고 남는 ',
        sym(lab[o].symbol),
        '가 맞은편이에요.',
      ]);
      if (solidId === 'cube') lines.push(['요령: 전개도에서 한 줄로 이어진 세 면 중 양 끝 면은 서로 마주봐요. 가운데 면을 하나 건너뛴 면이 맞은편이에요.']);
      if (opp) lines.push(opp);
      break;
    }
    case 3: {
      if (opp) lines.push(opp);
      const b = q.stem[1];
      if (b?.kind !== 'solid') break;
      const p = lookProblem(b.look, lab);
      if (p) lines.push(['(나)를 전개도와 비교하면: ', ...p, ' 그래서 같은 입체가 아니에요 (X).']);
      else {
        lines.push(...cornerLines(b.look, ['(나): ']));
        lines.push(['전개도를 접어도 이 면들이 같은 순서·같은 방향으로 모여요. 그래서 같은 입체예요 (O).']);
      }
      break;
    }
    case 1:
    case 2:
    case 7:
    case 10: {
      const initial: SolidState = sol.kind === 'solid' ? sol.initial : { solidId, q: QUAT_IDENTITY, mirrored: false };
      const startLabel = sol.kind === 'fold' ? `'앞'이 정면에 오게 접으면` : '처음';
      if (opp) lines.push(opp);
      lines.push(...trackLines(initial, sol.ops, sol.labels, lab, startLabel));
      if (q.type !== 10 && ansFig?.kind === 'solid') lines.push(...cornerLines(ansFig.look, [...ansHead, '돌린 뒤 ']));
      if (q.type === 2 && ansFig?.kind === 'face') {
        const fin = lookOf(applyOps(initial, sol.ops, lab), lab);
        const o = orientationLine(fin, [ansFig.slot]);
        lines.push([...ansHead, '그 자리에는 ', sym(fin.slots[ansFig.slot].symbol), '가 와요.']);
        if (o) lines.push(o);
      }
      if (q.type === 10) lines.push([...ansHead, '이 순서대로 돌려야 (나)와 앞·위·오른쪽 면이 모두 같아져요.']);
      break;
    }
    default:
      return [];
  }
  return lines;
}
