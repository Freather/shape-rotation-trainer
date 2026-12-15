// 종합: 시간 제한 없이 여러 유형을 섞어 계속 풀기. 고르기 → 문제(바로 채점·풀이) → 다음 문제 → …
import { useRef, useState } from 'react';
import { ALL_MIX_GROUPS, AUTO_DOWN, AUTO_UP, MIX_GROUPS, nextAutoLevel, nextMixSpec, type AutoLevel } from '../../engine/mix';
import { QTYPE_NAMES, generateQuestion, type QType, type Question } from '../../engine/question';
import { makeRng, randomSeed } from '../../engine/rng';
import type { RuleSet } from '../../engine/rules';
import { buildRuleSet, useMix, useRecords, useSettings, type SetParams } from '../../store';
import { ComboBadge } from '../game/GameUi';
import { useGame } from '../game/useGame';
import { TypePic } from './PickerIcons';
import { QuestionView } from './QuestionView';
import { RuleSummary } from './RulePages';
import { SidePanel, type SideTab } from './SidePanel';

interface Item {
  q: Question;
  setParams: SetParams | null;
  ruleSet: RuleSet | null;
}

export function Mix() {
  const { groups, level, auto, set } = useMix();
  const gameOn = useSettings((s) => s.gameOn);
  const allowMirror = useSettings((s) => s.allowMirrorRules);
  const addAnswer = useRecords((s) => s.addAnswer);
  const addWrong = useRecords((s) => s.addWrong);
  const game = useGame();
  const [item, setItem] = useState<Item | null>(null);
  const [num, setNum] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState({ ok: 0, total: 0 });
  const [showSide, setShowSide] = useState(true);
  const [tab, setTab] = useState<SideTab>('scratch');
  const t0 = useRef(0);

  const make = (lv: number, prev: QType | null): Item => {
    // 드물게 조건에 맞는 문제를 못 만드는 씨앗이 있어 몇 번 다시 시도한다
    for (let tries = 0; ; tries++) {
      try {
        const spec = nextMixSpec(groups, lv, prev, makeRng(randomSeed()));
        const base = { level: spec.level, seed: randomSeed() };
        const setParams: SetParams | null = !spec.ruleKind ? null : spec.ruleKind === 'solid' ? { kind: 'solid', ...base, allowMirror } : { kind: spec.ruleKind, ...base };
        const ruleSet = setParams ? buildRuleSet(setParams) : null;
        return { q: generateQuestion({ type: spec.type, level: spec.level, seed: randomSeed(), ruleSet: ruleSet ?? undefined }), setParams, ruleSet };
      } catch (e) {
        if (tries >= 20) throw e;
      }
    }
  };

  const show = (a: AutoLevel, prev: QType | null) => {
    setItem(make(level || a.level, prev));
    setSelected(null);
    setNum((n) => n + 1);
    t0.current = performance.now();
    window.scrollTo({ top: 0 });
  };

  const start = () => {
    setNum(0);
    setScore({ ok: 0, total: 0 });
    show(auto, null);
  };

  const answer = (i: number) => {
    if (!item || selected !== null) return;
    const { q, setParams } = item;
    const correct = i === q.answer;
    const tag = q.options[i].tag;
    setSelected(i);
    setScore((s) => ({ ok: s.ok + (correct ? 1 : 0), total: s.total + 1 }));
    addAnswer({ ts: Date.now(), type: q.type, level: q.level, solidId: q.solidId, correct, timeMs: performance.now() - t0.current, tag, mode: 'practice' });
    if (!correct) addWrong({ type: q.type, level: q.level, seed: q.seed, setParams: setParams ?? undefined, tag });
    if (!level) set({ auto: nextAutoLevel(auto, correct) });
  };

  const next = () => show(auto, item?.q.type ?? null);
  const skip = () => {
    const a = level ? auto : nextAutoLevel(auto, false);
    if (!level) set({ auto: a });
    show(a, item?.q.type ?? null);
  };

  if (!item) {
    const toggle = (id: (typeof groups)[number]) => set({ groups: groups.includes(id) ? groups.filter((g) => g !== id) : [...groups, id] });
    const all = groups.length === ALL_MIX_GROUPS.length;
    return (
      <div className="panel mix-config">
        <h2>종합</h2>
        <p className="lead">시간 제한 없이 여러 유형을 섞어서 계속 풀어요. 답을 고르면 바로 채점하고 풀이를 보여 줘요.</p>
        {score.total > 0 && (
          <p className="mix-last">
            방금 {score.total}문제 중 <b>{score.ok}개</b> 맞혔어요.
          </p>
        )}
        <div className="field-label">
          나올 유형{' '}
          <button className="link" onClick={() => set({ groups: all ? [] : ALL_MIX_GROUPS })}>
            {all ? '모두 끄기' : '모두 고르기'}
          </button>
        </div>
        <div className="mix-groups">
          {MIX_GROUPS.map((g) => {
            const on = groups.includes(g.id);
            return (
              <button key={g.id} className={on ? 'mix-group on' : 'mix-group'} aria-pressed={on} onClick={() => toggle(g.id)}>
                <b>
                  {on ? '✓ ' : ''}
                  {g.title}
                </b>
                <TypePic type={g.types[0]} />
                <span className="muted small">{g.types.length}가지 유형</span>
              </button>
            );
          })}
        </div>
        <div className="field-label">난이도</div>
        <div className="seg">
          <button className={level === 0 ? 'on' : ''} onClick={() => set({ level: 0 })}>
            자동
          </button>
          {[1, 2, 3, 4, 5].map((l) => (
            <button key={l} className={level === l ? 'on' : ''} onClick={() => set({ level: l })}>
              {l}
            </button>
          ))}
        </div>
        <p className="muted small">
          {level === 0
            ? `지금 레벨 ${auto.level}부터 시작해요. ${AUTO_UP}번 연속 맞히면 한 단계 오르고, ${AUTO_DOWN}번 연속 틀리거나 건너뛰면 한 단계 내려가요.`
            : `레벨 ${level} 문제만 나와요.${level === 5 ? ' 평면 도형은 4까지 있어요.' : ''}`}
        </p>
        <div className="start-row">
          <button className="primary big" onClick={start} disabled={groups.length === 0}>
            시작하기
          </button>
          {groups.length === 0 && <span className="muted small">유형을 하나 이상 골라 주세요.</span>}
        </div>
      </div>
    );
  }

  const { q, ruleSet } = item;
  const revealed = selected !== null;
  return (
    <div>
      <div className="toolbar">
        <button onClick={() => setItem(null)}>그만하기</button>
        <span>
          {QTYPE_NAMES[q.type]} · 레벨 {q.level}
        </span>
        <span className="spacer" />
        {gameOn && <ComboBadge combo={game.combo} />}
        <span className="muted">
          {score.total}문제 중 {score.ok}개 맞힘
        </span>
        <button onClick={() => setShowSide((s) => !s)}>{showSide ? '옆 창 닫기' : '돌려보기·대화 열기'}</button>
      </div>
      {ruleSet && <RuleSummary set={ruleSet} />}
      <div className={showSide ? 'practice-grid' : ''}>
        <div style={{ minWidth: 0 }}>
          <QuestionView key={num} q={q} number={num} selected={selected} onSelect={answer} revealed={revealed} />
          <div className="next-row mix-next">
            {revealed ? (
              <button className="primary big" onClick={next}>
                다음 문제
              </button>
            ) : (
              <button onClick={skip}>건너뛰기</button>
            )}
          </div>
        </div>
        {showSide && <SidePanel key={num} q={q} ruleSet={ruleSet} selected={selected} revealed={revealed} tab={tab} onTab={setTab} />}
      </div>
    </div>
  );
}
