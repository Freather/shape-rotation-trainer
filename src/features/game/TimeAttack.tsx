// 60초 타임어택: 준비 → 풀기(남은 시간 막대, 점수, 연속) → 결과(최고 기록, 등급)
import { useEffect, useMemo, useRef, useState } from 'react';
import { MISTAKE_NAMES, generateQuestion, optionMark, type Question } from '../../engine/question';
import { SolutionView } from '../../render/SolutionPlayer';
import { randomSeed } from '../../engine/rng';
import {
  TA_DURATION_MS,
  TA_PENALTY_MS,
  TA_START,
  TA_STREAK_BONUS_EVERY,
  taAnswer,
  taQuestionParams,
  taRank,
  taRemaining,
  type TaRun,
  type TaState,
} from '../../engine/timeAttack';
import { useRecords, useTimeAttack } from '../../store';
import { FigureView } from '../../ui/FigureView';
import { Parts } from '../../ui/Parts';

type Phase = 'ready' | 'play' | 'done';

export function TimeAttack() {
  const runs = useTimeAttack((s) => s.runs);
  const addRun = useTimeAttack((s) => s.addRun);
  const addAnswer = useRecords((s) => s.addAnswer);
  const [phase, setPhase] = useState<Phase>('ready');
  const [runSeed, setRunSeed] = useState(0);
  const [index, setIndex] = useState(0);
  const [st, setSt] = useState<TaState>(TA_START);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [flash, setFlash] = useState<{ pick: number; ok: boolean } | null>(null);
  /** 틀려서 풀이를 보는 중 (시계 멈춤) */
  const paused = !!flash && !flash.ok;
  const [last, setLast] = useState<{ run: TaRun; prevBest: number } | null>(null);
  const qStart = useRef(0);
  const stRef = useRef(st);
  stRef.current = st;

  const best = runs.reduce((m, r) => Math.max(m, r.score), 0);
  const q: Question | null = useMemo(() => (phase === 'play' ? generateQuestion(taQuestionParams(runSeed, index)) : null), [phase, runSeed, index]);

  const start = () => {
    setRunSeed(randomSeed());
    setIndex(0);
    setSt(TA_START);
    const t = performance.now();
    setStartedAt(t);
    setNow(t);
    qStart.current = t;
    setFlash(null);
    setPhase('play');
  };

  // 시계: 0.1초마다 갱신, 시간이 다 되면 결과로
  useEffect(() => {
    if (phase !== 'play' || paused) return;
    const id = setInterval(() => {
      const t = performance.now();
      setNow(t);
      if (taRemaining(startedAt, t, stRef.current) <= 0) {
        clearInterval(id);
        const s = stRef.current;
        const run: TaRun = { ts: Date.now(), score: s.score, correct: s.correct, total: s.total, bestStreak: s.bestStreak };
        setLast({ run, prevBest: best });
        addRun(run);
        setPhase('done');
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, startedAt, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  const nextQuestion = () => {
    setFlash(null);
    setIndex((n) => n + 1);
    qStart.current = performance.now();
  };

  // 틀리면 시계를 멈추고 정답·풀이를 보여 준다. '계속하기'를 누르면 멈춘 만큼 시작 시각을 밀어 시간을 돌려준다
  const pausedAt = useRef<number | null>(null);
  const resume = () => {
    if (pausedAt.current !== null) {
      const d = performance.now() - pausedAt.current;
      setStartedAt((s) => s + d);
      pausedAt.current = null;
    }
    nextQuestion();
  };

  const answer = (i: number) => {
    if (!q || flash) return;
    const ok = i === q.answer;
    const t = performance.now();
    addAnswer({ ts: Date.now(), type: q.type, level: q.level, solidId: q.solidId, correct: ok, timeMs: t - qStart.current, tag: q.options[i].tag, mode: 'practice' });
    setSt((s) => taAnswer(s, ok));
    setFlash({ pick: i, ok });
    if (ok) setTimeout(nextQuestion, 350);
    else pausedAt.current = t;
  };

  if (phase === 'ready') {
    return (
      <div className="panel ta-ready">
        <div className="ta-hero">⏱️</div>
        <h2>60초 타임어택</h2>
        <p className="lead">60초 동안 쉬운 도형 문제를 최대한 많이 맞혀 보세요.</p>
        <ul className="ta-rules">
          <li><b>정답</b> +1점</li>
          <li><b>{TA_STREAK_BONUS_EVERY}연속 정답</b>마다 +1점 더</li>
          <li><b>오답</b>은 시간 −{TA_PENALTY_MS / 1000}초</li>
          <li>10문제마다 조금씩 어려워져요</li>
        </ul>
        {best > 0 && (
          <p className="ta-best">
            내 최고 기록 <b>{best}점</b> {taRank(best).icon}
          </p>
        )}
        <button className="primary big" onClick={start}>
          시작!
        </button>
        <RecentRuns runs={runs} />
      </div>
    );
  }

  if (phase === 'done' && last) {
    const rank = taRank(last.run.score);
    const newBest = last.run.score > last.prevBest;
    const acc = last.run.total ? Math.round((last.run.correct / last.run.total) * 100) : 0;
    return (
      <div className={newBest ? 'panel ta-done new-best' : 'panel ta-done'}>
        {newBest && <div className="ta-confetti" aria-hidden="true">{'🎉✨🎊✨🎉'}</div>}
        <div className="ta-rank">{rank.icon}</div>
        <h2>
          {last.run.score}점 · {rank.name}
        </h2>
        {newBest ? <p className="ta-newbest">최고 기록 경신!{last.prevBest > 0 && ` (이전 ${last.prevBest}점)`}</p> : <p className="muted">최고 기록 {last.prevBest}점</p>}
        <div className="ta-stats">
          <span><b>{last.run.correct}</b>정답</span>
          <span><b>{acc}%</b>정답률</span>
          <span><b>{last.run.bestStreak}</b>최고 연속</span>
        </div>
        <div className="start-row" style={{ justifyContent: 'center' }}>
          <button className="primary big" onClick={start}>
            다시 하기
          </button>
          <button onClick={() => setPhase('ready')}>처음으로</button>
        </div>
        <RecentRuns runs={runs} />
      </div>
    );
  }

  if (!q) return null;
  const remain = taRemaining(startedAt, now, st);
  const textOpts = q.options.some((o) => o.figure.kind === 'text' || o.figure.kind === 'ox');
  return (
    <div className="ta-play">
      <div className="ta-bar">
        <span className={remain < 10_000 ? 'ta-time urgent' : 'ta-time'}>{Math.ceil(remain / 1000)}초</span>
        <span className="ta-track">
          <span style={{ width: `${(remain / TA_DURATION_MS) * 100}%` }} className={remain < 10_000 ? 'urgent' : ''} />
        </span>
        <span className="ta-score">{st.score}점</span>
        {st.streak >= 2 && <span className="combo" key={st.streak}>🔥 {st.streak}</span>}
      </div>
      <div className={flash ? (flash.ok ? 'question paper ta-q flash-ok' : 'question paper ta-q flash-ng') : 'question paper ta-q'}>
        <div className="q-head">
          <span className="q-num">{index + 1}.</span>
          <span className="q-prompt">{q.prompt}</span>
        </div>
        <div className="stem">
          {q.stem.map((f, i) => (
            <FigureView key={i} fig={f} size={q.stem.length > 1 ? 130 : 160} />
          ))}
        </div>
        {q.stemOps && (
          <ol className="stem-ops">
            {q.stemOps.map((p, i) => (
              <li key={i}>
                <Parts parts={p} />
              </li>
            ))}
          </ol>
        )}
        <div className={textOpts ? 'options options-text' : 'options'}>
          {q.options.map((o, i) => {
            const cls = ['option'];
            if (flash && i === q.answer) cls.push('correct');
            if (flash && flash.pick === i && !flash.ok) cls.push('wrong');
            return (
              <button key={i} className={cls.join(' ')} onClick={() => answer(i)} disabled={!!flash}>
                <span className="opt-mark">{optionMark(i)}</span>
                <FigureView fig={o.figure} size={o.figure.kind === 'solid' ? 120 : 100} seeThrough={o.figure.kind === 'solid'} />
              </button>
            );
          })}
        </div>
        {flash?.ok && (
          <div className="result-banner good ta-result" role="status">
            <span className="result-mark" aria-hidden="true">O</span>
            <b>정답이에요!</b>
          </div>
        )}
        {paused && flash && (
          <div className="feedback">
            <div className="result-banner bad" role="status">
              <span className="result-mark" aria-hidden="true">X</span>
              <span>
                <b>오답이에요</b> <span className="ta-penalty-inline">−{TA_PENALTY_MS / 1000}초</span>
                <span className="result-sub">
                  정답은 {optionMark(q.answer)}번이에요. 고른 {optionMark(flash.pick)}번은 '{MISTAKE_NAMES[q.options[flash.pick].tag]}' 함정이었어요. 풀이를 보는 동안 시간은 멈춰요.
                </span>
              </span>
            </div>
            <SolutionView sol={q.solution} />
            <div className="next-row">
              <button className="primary big" onClick={resume} autoFocus>
                계속하기
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function RecentRuns({ runs }: { runs: TaRun[] }) {
  if (!runs.length) return null;
  const recent = runs.slice(-5).reverse();
  const max = Math.max(...runs.map((r) => r.score), 1);
  return (
    <div className="ta-recent">
      <h4>최근 기록</h4>
      {recent.map((r) => (
        <div key={r.ts} className="ta-recent-row">
          <span className="muted small">{new Date(r.ts).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}</span>
          <span className="ta-recent-track">
            <span style={{ width: `${(r.score / max) * 100}%` }} />
          </span>
          <b>{r.score}점</b>
        </div>
      ))}
    </div>
  );
}
