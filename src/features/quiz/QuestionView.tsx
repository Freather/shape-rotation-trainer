import { useEffect, useRef, useState } from 'react';
import { BLOCK_TYPES, MISTAKE_NAMES, optionMark, type Question } from '../../engine/question';
import { FigureView } from '../../ui/FigureView';
import { Parts, RuleBadge } from '../../ui/Parts';
import { SolutionView } from '../../render/SolutionPlayer';
import { KeyPoints } from './KeyPoints';
import { VIEW_LABEL, type AxisMark } from '../../render/AxisMarks';
import { VIEW_AXIS, type View } from '../../engine/rotation';
import { SOLID_NAMES } from '../../engine/solids';
import { BLOCK_FACTS, COMMON_FACTS, SOLID_FACTS, TYPE_TIPS } from './tips';

/** 풀이 아래: 유형별 빨리 푸는 요령 + 알아둘 것 */
function Tips({ q }: { q: Question }) {
  const solidFacts = q.solidId ? SOLID_FACTS[q.solidId] : [];
  const isSolid = q.type !== 8 && q.type !== 9 && !!q.solidId;
  return (
    <div className="tips">
      <h4>빨리 푸는 요령</h4>
      <ul>
        {TYPE_TIPS[q.type].map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
      {BLOCK_TYPES.includes(q.type) && (
        <>
          <h4>알아둘 것: 쌓기나무</h4>
          <ul>
            {BLOCK_FACTS.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </>
      )}
      {isSolid && (
        <>
          <h4>알아둘 것: {SOLID_NAMES[q.solidId!]}</h4>
          <ul>
            {[...solidFacts, ...COMMON_FACTS].map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** 문제에 '앞/위/오른쪽에서 볼 때'가 나오면 그 방향을 그림에 표시 */
function viewMarks(q: Question): AxisMark[] {
  if (q.solution.kind !== 'solid') return [];
  const views = new Set<View>();
  for (const op of q.solution.ops) if (op.kind === 'view') views.add(op.view);
  return (['front', 'top', 'right'] as View[]).filter((v) => views.has(v)).map((v) => ({ dir: VIEW_AXIS[v], label: VIEW_LABEL[v] }));
}

export function QuestionView({
  q,
  number,
  selected,
  onSelect,
  revealed,
  extraTop,
}: {
  q: Question;
  number: number;
  selected: number | null;
  onSelect?: (i: number) => void;
  revealed: boolean;
  extraTop?: React.ReactNode;
}) {
  // 답을 고르면 풀이를 바로 펼쳐 보여 준다 (직접 닫을 수 있음)
  const [solChoice, setSolChoice] = useState<boolean | null>(null);
  const showSol = solChoice ?? revealed;
  const setShowSol = (f: (s: boolean) => boolean) => setSolChoice(f(showSol));
  const feedbackRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (revealed && onSelect) feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [revealed]); // eslint-disable-line react-hooks/exhaustive-deps
  const textOptions = q.options.some((o) => o.figure.kind === 'text' || o.figure.kind === 'ox');
  const correct = selected === q.answer;
  // 오른쪽 클릭으로 제외한 보기. 실수로 고르지 않게, 제외한 보기를 왼쪽 클릭하면 답이 되지 않고 제외만 풀린다
  const [excluded, setExcluded] = useState<number[]>([]);
  const canAnswer = !!onSelect && !revealed;
  const toggleExclude = (i: number) => setExcluded((ex) => (ex.includes(i) ? ex.filter((x) => x !== i) : [...ex, i]));
  // 숫자 키 1~5로도 제외한다 (대화 창 같은 입력 칸에 쓰는 중이면 무시)
  useEffect(() => {
    if (!canAnswer) return;
    const onKey = (e: KeyboardEvent) => {
      const i = Number(e.key) - 1;
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || !(i >= 0 && i < q.options.length) || i === selected) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
      toggleExclude(i);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canAnswer, selected, q]);
  const marks = viewMarks(q);
  return (
    <div className="question paper">
      <div className="q-head">
        <span className="q-num">{number}.</span>
        <span className="q-prompt">{q.prompt}</span>
      </div>
      {extraTop}
      <div className="stem">
        {q.stem.map((f, i) => (
          <FigureView key={i} fig={f} size={q.stem.length > 1 ? 170 : 200} marks={i === 0 ? marks : undefined} />
        ))}
        {q.seq && (
          <div className="seq" aria-label="적용할 규칙 순서">
            {q.seq.map((id, i) => (
              <span key={i}>
                {i > 0 && <span className="seq-arrow">→</span>}
                {id === 0 ? <span className="rule-badge rule-q">?</span> : <RuleBadge id={id} />}
              </span>
            ))}
          </div>
        )}
      </div>
      {marks.length > 0 && (
        <p className="axis-note">
          빨간 점이 {marks.map((m) => m.label).join('·')} 쪽이에요. '{marks[0].label}에서 볼 때'는 그 점 쪽에서 도형을 바라본다는 뜻이에요.
        </p>
      )}
      <details className="tips-toggle">
        <summary>푸는 요령 보기</summary>
        <Tips q={q} />
      </details>
      {q.stemOps && (
        <ol className="stem-ops">
          {q.stemOps.map((p, i) => (
            <li key={i}>
              <Parts parts={p} />
            </li>
          ))}
        </ol>
      )}
      {canAnswer && <p className="exclude-hint muted small">아닌 것 같은 보기는 마우스 오른쪽 버튼이나 숫자 키 1~{q.options.length}로 제외할 수 있어요. 다시 누르면 돌아와요.</p>}
      <div
        className={q.type === 21 ? 'options options-rules' : textOptions ? 'options options-text' : 'options'}
        // 보기 사이 빈틈을 눌러도 브라우저 메뉴가 뜨지 않게
        onContextMenu={canAnswer ? (e) => e.preventDefault() : undefined}
      >
        {q.options.map((o, i) => {
          const cls = ['option'];
          const out = excluded.includes(i);
          if (out && !revealed) cls.push('excluded');
          if (!revealed && selected === i) cls.push('selected');
          if (revealed && i === q.answer) cls.push('correct');
          if (revealed && selected === i && i !== q.answer) cls.push('wrong');
          return (
            <button
              key={i}
              className={cls.join(' ')}
              onClick={onSelect ? () => (out && !revealed ? toggleExclude(i) : onSelect(i)) : undefined}
              onContextMenu={
                canAnswer
                  ? () => {
                      if (selected !== i) toggleExclude(i);
                    }
                  : undefined
              }
              title={out && !revealed ? '제외한 보기예요. 누르면 다시 고를 수 있어요' : undefined}
              disabled={!onSelect}
            >
              <span className="opt-mark">{optionMark(i)}</span>
              <FigureView fig={o.figure} size={o.figure.kind === 'solid' || o.figure.kind === 'octa' ? 150 : q.options.length > 2 ? 120 : 100} seeThrough={o.figure.kind === 'solid'} />
              {revealed && (
                <span className="opt-labels">
                  {selected === i && <span className="label mine">내 답</span>}
                  {i === q.answer && <span className="label answer">정답</span>}
                  {out && <span className="label tag">제외함</span>}
                  {i !== q.answer && selected === i && <span className="label tag">{MISTAKE_NAMES[o.tag]}</span>}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {revealed && (
        <div className="feedback" ref={feedbackRef}>
          <div className={correct ? 'result-banner good' : 'result-banner bad'} role="status">
            <span className="result-mark" aria-hidden="true">{correct ? 'O' : 'X'}</span>
            <span>
              <b>{selected === null ? '답을 고르지 않았어요' : correct ? '정답이에요!' : '오답이에요'}</b>
              {!correct && (
                <span className="result-sub">
                  정답은 {optionMark(q.answer)}번이에요.
                  {selected !== null && ` 고른 ${optionMark(selected)}번은 '${MISTAKE_NAMES[q.options[selected].tag]}' 함정이었어요.`}
                </span>
              )}
            </span>
          </div>
          <KeyPoints q={q} selected={selected} />
          <button onClick={() => setShowSol((s) => !s)}>{showSol ? '풀이 그림 닫기' : '풀이 그림 보기'}</button>
          {showSol && <SolutionView sol={q.solution} />}
        </div>
      )}
    </div>
  );
}
