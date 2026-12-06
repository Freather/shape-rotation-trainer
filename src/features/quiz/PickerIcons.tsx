// 문제풀이 고르기 화면의 그림 아이콘: 유형(무엇을 보고 → 무엇을 고르나), 도형, 레벨 별.
// 글을 읽지 않아도 한눈에 알 수 있도록 단순한 선 그림으로만 그린다.
import type { ReactNode } from 'react';
import type { QType } from '../../engine/question';
import type { SolidId } from '../../engine/solids';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const SOFT = { ...S, strokeWidth: 1, opacity: 0.55 };

// ---------------- 기본 그림 (24×24 칸 안에 그림, x·y로 위치 이동) ----------------

function At({ x = 0, y = 0, s = 1, children }: { x?: number; y?: number; s?: number; children: ReactNode }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>;
}

/** 정육면체 (등각) */
const Cube = () => (
  <g {...S}>
    <path d="M12 3 L20 7.5 L20 16.5 L12 21 L4 16.5 L4 7.5 Z" />
    <path d="M4 7.5 L12 12 L20 7.5 M12 12 L12 21" />
  </g>
);
const Tetra = () => (
  <g {...S}>
    <path d="M12 3 L21 19 L3 19 Z" />
    <path d="M12 3 L13.5 14 L21 19 M13.5 14 L3 19" {...SOFT} />
  </g>
);
const Octa = () => (
  <g {...S}>
    <path d="M12 2 L21 12 L12 22 L3 12 Z" />
    <path d="M3 12 L10 14.5 L21 12 M12 2 L10 14.5 L12 22" />
  </g>
);
const Dodeca = () => (
  <g {...S}>
    <path d="M12 2.5 L21.2 9.2 L17.7 20 L6.3 20 L2.8 9.2 Z" />
    <path d="M12 7 L16.3 10.2 L14.7 15.3 L9.3 15.3 L7.7 10.2 Z" />
    <path d="M12 2.5 L12 7 M21.2 9.2 L16.3 10.2 M17.7 20 L14.7 15.3 M6.3 20 L9.3 15.3 M2.8 9.2 L7.7 10.2" {...SOFT} />
  </g>
);
const Icosa = () => (
  <g {...S}>
    <path d="M12 2.5 L20.5 7.3 L20.5 16.7 L12 21.5 L3.5 16.7 L3.5 7.3 Z" />
    <path d="M7.5 14.5 L16.5 14.5 L12 6.8 Z" />
    <path d="M12 2.5 L12 6.8 M3.5 7.3 L12 6.8 L20.5 7.3 M3.5 16.7 L7.5 14.5 L12 21.5 L16.5 14.5 L20.5 16.7 M3.5 7.3 L7.5 14.5 M20.5 7.3 L16.5 14.5" {...SOFT} />
  </g>
);
/** 십자 전개도 */
const Net = ({ mark }: { mark?: [number, number][] }) => (
  <g {...S}>
    <path d="M8 2 H14 V8 H20 V14 H14 V20 H8 V14 H2 V8 H8 Z" />
    <path d="M8 8 H14 V14 H8 Z M14 14 V20" {...SOFT} />
    {mark?.map(([x, y], i) => <rect key={i} x={x} y={y} width={6} height={6} fill="currentColor" opacity={0.35} stroke="none" />)}
  </g>
);
/** 쌓기나무 (작은 정육면체 3개) */
const Blocks = () => (
  <g {...S} strokeWidth={1.3}>
    <path d="M7 10 L12 12.5 L12 19 L7 16.5 Z M12 12.5 L17 10 L17 16.5 L12 19" />
    <path d="M7 10 L12 7.5 L17 10" />
    <path d="M12 7.5 L12 1.5 L17 4 L17 10 M12 1.5 L7 4 L7 10" />
    <path d="M17 10 L22 12.5 L22 19 L17 21.5 L12 19" />
  </g>
);
/** 다트판 (평면 방사형) */
const Dart = () => (
  <g {...S}>
    <circle cx={12} cy={12} r={10} />
    <circle cx={12} cy={12} r={5.5} />
    <path d="M12 2 V22 M2 12 H22" />
    <path d="M12 2 A10 10 0 0 1 22 12 L17.5 12 A5.5 5.5 0 0 0 12 6.5 Z" fill="currentColor" opacity={0.35} stroke="none" />
  </g>
);
/** 그림이 그려진 정팔면체 */
const OctaPic = () => (
  <g>
    <Octa />
    <circle cx={14.5} cy={8.5} r={1.6} fill="currentColor" />
    <path d="M6 10.5 l2 -2 l2 2 z" fill="currentColor" />
  </g>
);
/** 한 면 (정사각형 안에 기호) */
const Face = () => (
  <g {...S}>
    <rect x={4} y={4} width={16} height={16} />
    <path d="M12 8 L16 15 H8 Z" fill="currentColor" stroke="none" />
  </g>
);
/** 눈 (방향에서 보기) */
const Eye = () => (
  <g {...S}>
    <path d="M2 12 Q12 3 22 12 Q12 21 2 12 Z" />
    <circle cx={12} cy={12} r={3} fill="currentColor" />
  </g>
);
/** 세 방향 모양 (작은 격자 3개) */
const Views = () => (
  <g {...S} strokeWidth={1.2}>
    <path d="M1 8 H7 V14 H1 Z M1 14 H7 V20 H1 Z M4 8 V20" />
    <path d="M9 14 H15 V20 H9 Z M12 14 V20" />
    <path d="M17 8 H23 V20 H17 Z M17 14 H23" />
  </g>
);

// ---------------- 기호 ----------------

const Arrow = () => <path d="M2 12 H20 M15 7 L20 12 L15 17" {...S} />;
const Rotate = () => (
  <g {...S}>
    <path d="M19 12 A7 7 0 1 1 15.5 6" />
    <path d="M15 2 L16 6.5 L11.5 7.5" />
  </g>
);
const Question = () => (
  <g>
    <rect x={2} y={2} width={20} height={20} rx={3} {...S} strokeDasharray="3 2.5" />
    <text x={12} y={17} textAnchor="middle" fontSize={14} fontWeight={800} fill="currentColor">?</text>
  </g>
);
/** 규칙 번호 칸 (시험지의 [1] [3] 같은 표시) */
const Badge = ({ n }: { n: string }) => (
  <g>
    <rect x={1} y={5} width={22} height={14} {...S} strokeWidth={1.3} />
    <text x={12} y={16} textAnchor="middle" fontSize={n.length > 2 ? 8 : n.length > 1 ? 9 : 11} fontWeight={800} fill="currentColor" stroke="none">{n}</text>
  </g>
);
const Eq = ({ q }: { q?: boolean }) => (
  <g>
    <path d="M5 9 H19 M5 15 H19" {...S} />
    {q && <text x={12} y={8} textAnchor="middle" fontSize={8} fontWeight={800} fill="currentColor">?</text>}
  </g>
);
const Plus = () => <path d="M12 5 V19 M5 12 H19" {...S} />;
const OX = () => (
  <g {...S}>
    <circle cx={7} cy={12} r={4.5} />
    <path d="M14 7.5 L22 16.5 M22 7.5 L14 16.5" />
  </g>
);
const IfIcon = () => (
  <g>
    <path d="M12 2 L22 12 L12 22 L2 12 Z" {...S} />
    <text x={12} y={15.5} textAnchor="middle" fontSize={9} fontWeight={800} fill="currentColor">if</text>
  </g>
);

/** 아이콘 칸을 왼쪽부터 늘어놓기 (칸 하나 = 24, 기호는 작게) */
function Row({ items }: { items: ReactNode[] }) {
  // 그림은 24, 기호(작은 것)는 16 폭
  return (
    <svg className="pic-row" viewBox={`0 0 ${items.length * 22} 24`} height={30} preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      {items.map((it, i) => (
        <At key={i} x={i * 22}>
          {it}
        </At>
      ))}
    </svg>
  );
}
const sm = (n: ReactNode) => (
  <At x={4} y={4} s={0.66}>
    {n}
  </At>
);

/** 유형 그림: [보는 것] → [고르는 것]. Row가 순서대로 key를 붙여 그리므로 여기서는 key가 필요 없다 */
/* eslint-disable react/jsx-key */
export const TYPE_PICS: Record<QType, ReactNode[]> = {
  1: [<Cube />, <Badge n="1→3" />, sm(<Arrow />), <Question />],
  2: [<Cube />, sm(<Rotate />), sm(<Arrow />), <Face />],
  3: [<Net />, sm(<Eq q />), <Cube />, sm(<OX />)],
  10: [<Cube />, sm(<Arrow />), <Cube />, <Badge n="?" />],
  11: [<Badge n="1" />, sm(<Eq />), <Rotate />],
  20: [<OctaPic />, <Badge n="2" />, sm(<Arrow />), <Question />],
  4: [<Net />, sm(<Arrow />), <Cube />],
  5: [<Cube />, sm(<Arrow />), <Net />],
  6: [<Net mark={[[8, 2], [8, 14]]} />],
  7: [<Net />, sm(<Arrow />), <Cube />, sm(<Rotate />)],
  12: [<Blocks />, <Badge n="1→3" />, sm(<Arrow />), <Question />],
  13: [<Blocks />, sm(<Rotate />), sm(<Arrow />), <Question />],
  17: [<Blocks />, sm(<Plus />), <Blocks />, sm(<Rotate />)],
  14: [<Blocks />, sm(<Eq q />), <Blocks />],
  15: [<Blocks />, sm(<Eye />), <Views />],
  16: [<Blocks />, sm(<Plus />), <Question />],
  18: [<Views />, sm(<Arrow />), <Blocks />],
  19: [<Blocks />, sm(<Arrow />), <Blocks />, <Badge n="?" />],
  21: [<Dart />, <Badge n="?" />, sm(<Arrow />), <Dart />],
  22: [sm(<IfIcon />), sm(<Arrow />), <OctaPic />, <Question />],
  8: [<Dart />, <Badge n="1→2" />, sm(<Arrow />), <Question />],
  9: [<Dart />, sm(<Arrow />), <Dart />, <Badge n="?" />],
};

export function TypePic({ type }: { type: QType }) {
  return <Row items={TYPE_PICS[type]} />;
}

const SOLID_PIC: Record<SolidId, () => ReactNode> = { cube: Cube, tetra: Tetra, octa: Octa, dodeca: Dodeca, icosa: Icosa };

export function SolidPic({ id, size = 28 }: { id: SolidId; size?: number }) {
  const P = SOLID_PIC[id];
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <P />
    </svg>
  );
}

export function BlocksPic({ n, size = 28 }: { n: number; size?: number }) {
  return (
    <span className="pic-count">
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <Blocks />
      </svg>
      ×{n}
    </span>
  );
}

/** 다트판 칸 수 그림 */
export function DartPic({ sectors, size = 28, shape = 'circle' }: { sectors: number; size?: number; shape?: 'circle' | 'poly' | 'petal' }) {
  const lines = Array.from({ length: sectors }, (_, i) => {
    const a = (i / sectors) * Math.PI * 2 - Math.PI / 2;
    return `M12 12 L${12 + 10 * Math.cos(a)} ${12 + 10 * Math.sin(a)}`;
  }).join(' ');
  const outer =
    shape === 'circle' ? (
      <circle cx={12} cy={12} r={10} />
    ) : shape === 'petal' ? (
      <path d={Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; const b = ((i + 1) / 6) * Math.PI * 2; return `${i ? '' : `M${12 + 8 * Math.cos(a)} ${12 + 8 * Math.sin(a)} `}Q${12 + 13 * Math.cos((a + b) / 2)} ${12 + 13 * Math.sin((a + b) / 2)} ${12 + 8 * Math.cos(b)} ${12 + 8 * Math.sin(b)}`; }).join(' ')} />
    ) : (
      <path d="M12 2 L20.7 7 L20.7 17 L12 22 L3.3 17 L3.3 7 Z" />
    );
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <g {...S}>
        {outer}
        <circle cx={12} cy={12} r={5} />
        <path d={lines} {...SOFT} />
      </g>
    </svg>
  );
}

export function OctaPicIcon({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <OctaPic />
    </svg>
  );
}

/** 회전 횟수: ↻ 아이콘을 n개 */
export function Turns({ min, max }: { min: number; max: number }) {
  return (
    <span className="turns" title={min === max ? `${min}번 돌려요` : `${min}~${max}번 돌려요`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" width={11} height={11} aria-hidden="true" className={i < min ? '' : 'maybe'}>
          <Rotate />
        </svg>
      ))}
    </span>
  );
}

export function Stars({ n, max = 5 }: { n: number; max?: number }) {
  return (
    <span className="stars" aria-label={`난이도 ${n}/${max}`}>
      {'★'.repeat(n)}
      <span className="off">{'★'.repeat(max - n)}</span>
    </span>
  );
}
