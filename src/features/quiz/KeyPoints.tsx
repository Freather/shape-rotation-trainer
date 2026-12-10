// 핵심 풀이: 마주보는 면, 꼭짓점을 도는 순서, 그림 방향, 오답 이유를 글로
import { useMemo } from 'react';
import { explainQuestion } from '../../engine/explain';
import type { Question } from '../../engine/question';
import { Parts } from '../../ui/Parts';

export function KeyPoints({ q, selected }: { q: Question; selected: number | null }) {
  const lines = useMemo(() => explainQuestion(q, selected), [q, selected]);
  if (!lines.length) return null;
  return (
    <div className="keypoints">
      <div className="keypoints-title">핵심 풀이</div>
      <ul>
        {lines.map((l, i) => {
          const first = typeof l[0] === 'string' ? l[0] : '';
          const cls = first.includes('✓') ? 'kp-ok' : first.includes('✗') ? 'kp-ng' : '';
          return (
            <li key={i} className={cls}>
              <Parts parts={l} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
