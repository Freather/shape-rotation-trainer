// 두 그림이 사람 눈에 "같은 그림"으로 보이는지. 보기에 똑같아 보이는 그림이 둘 나오지 않게 막는 데 쓴다.
// 데이터로는 달라도 (흐리게 비치는 뒷면만 다르거나, 별을 조금 돌린 것) 눈으로는 구분이 안 되는 경우가 있다.
import type { Figure } from './question';
import { dot, length } from './math';
import { OCTA_NORMALS, type OctaState } from './octa';
import { normalizeCells, type Cells } from './radial/model';
import { CAMERA_DIR, faceCircumradius, getSolid, type Solid } from './solids';
import type { Look, SlotLook } from './state';
import { getSymbol } from '../symbols/library';

/** 돌려도 거의 같아 보이는 그림 (별은 90° 돌려도 18° 기운 별로 보인다) */
export const spinsAlike = (symbol: string): boolean => getSymbol(symbol).rotationalOrder > 1;

/** 또렷한 차이는 1점, 작거나 비스듬해서 놓치기 쉬운 차이는 그보다 낮게. 모두 더해 1점이 안 되면 같은 그림으로 본다 */
const CLEAR = 1;
const FAINT = 0.5;
const VERY_FAINT = 0.25;

/**
 * 면에 그린 그림이 화면에서 얼마나 크게 보이는지 (입체 반지름 = 1).
 * 면이 작을수록, 비스듬할수록 작다. 정육면체 옆면이 0.39, 정팔면체 비스듬한 앞면이 0.24쯤.
 */
export function seenSize(solid: Solid, face: number): number {
  const inradius = faceCircumradius(solid, face) * Math.cos(Math.PI / solid.sides);
  return (inradius * (solid.sides === 3 ? 1.45 : 1.6) * dot(solid.faces[face].normal, CAMERA_DIR)) / length(solid.vertices[0]);
}
/** 이보다 작게 보이면 그림 방향만 다른 것을 알아보기 어렵다 */
const TURN_SIZE = 0.33;
/** 이보다 작게 보이면 다른 그림인 것도 알아보기 어렵다 */
const PIC_SIZE = 0.3;
/** 그림이 돌아간 것을 또렷하게 알아볼 수 있는 면인지 */
export const turnIsClear = (look: Look, face: number): boolean =>
  seenSize(getSolid(look.solidId), face) >= TURN_SIZE && !spinsAlike(look.slots[face].symbol);

function solidDiff(a: Look, b: Look): number {
  const solid = getSolid(a.solidId);
  let d = 0;
  for (const f of solid.faces) {
    if (dot(f.normal, CAMERA_DIR) <= 0.25) continue;
    const size = seenSize(solid, f.id);
    const [x, y] = [a.slots[f.id], b.slots[f.id]];
    if (x.symbol !== y.symbol) d += size >= PIC_SIZE ? CLEAR : FAINT;
    else if (slotTurned(x, y)) d += size >= TURN_SIZE ? CLEAR : VERY_FAINT;
  }
  return d;
}

const slotTurned = (x: SlotLook, y: SlotLook) => x.flip !== y.flip || (x.rot !== y.rot && !spinsAlike(x.symbol));

/** 정팔면체에서 앞을 향한 면 */
const isOctaFront = (i: number): boolean => OCTA_NORMALS[i][2] > 0;
/** 앞에서 또렷이 보이는 그림이 넉넉한지: 앞쪽 면에 둘 이상, 그중 하나는 위쪽 */
export const octaReadable = (s: OctaState): boolean =>
  s.filter((f, i) => f.pic && isOctaFront(i)).length >= 2 && s.some((f, i) => f.pic && isOctaFront(i) && OCTA_NORMALS[i][1] > 0 && !spinsAlike(f.pic.symbol));

function octaDiff(a: OctaState, b: OctaState): number {
  let d = 0;
  OCTA_NORMALS.forEach((n, i) => {
    // 뒤쪽 면은 흐리게 비쳐서 차이로 치지 않는다
    if (!isOctaFront(i)) return;
    const [x, y] = [a[i].pic, b[i].pic];
    if (!x && !y) return;
    // 아래쪽 앞면은 많이 비스듬해서 그림이 작게 보인다
    const upper = n[1] > 0;
    if (!x || !y || x.symbol !== y.symbol || x.white !== y.white) d += upper ? CLEAR : FAINT;
    else if (!spinsAlike(x.symbol) && x.up.some((v, k) => v !== y.up[k])) d += upper ? CLEAR : VERY_FAINT;
  });
  return d;
}

/** 가장 안쪽 층 번호 */
const INNER = 0;

function radialDiff(a: Cells, b: Cells): number {
  const [p, q] = [normalizeCells(a), normalizeCells(b)];
  let d = 0;
  p.forEach((ring, r) =>
    ring.forEach((x, k) => {
      const y = q[r][k];
      if (x.fill !== y.fill) d += CLEAR;
      else if (x.symbol !== y.symbol) d += r === INNER ? VERY_FAINT : CLEAR;
      // 칸 속 그림은 작아서 하나만 돌아간 것은 놓치기 쉽다. 가장 안쪽 칸은 더 작다
      else if (x.symbol && (x.mirrored !== y.mirrored || (x.rot !== y.rot && !spinsAlike(x.symbol)))) d += r === INNER ? VERY_FAINT : FAINT;
    }),
  );
  return d;
}

/** 눈으로 구분하기 어려울 만큼 같은 그림인지 */
export function looksSame(a: Figure, b: Figure): boolean {
  if (a.kind === 'solid' && b.kind === 'solid') return a.look.solidId === b.look.solidId && solidDiff(a.look, b.look) < CLEAR;
  if (a.kind === 'octa' && b.kind === 'octa') return octaDiff(a.state, b.state) < CLEAR;
  if (a.kind === 'radial' && b.kind === 'radial') return radialDiff(a.cells, b.cells) < CLEAR;
  if (a.kind === 'face' && b.kind === 'face') return a.look.symbol === b.look.symbol && !slotTurned(a.look, b.look);
  return false;
}
