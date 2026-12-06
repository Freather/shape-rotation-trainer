// 문제풀이 (연습 모드): 유형·레벨 선택 → (규칙형이면 규칙 설명) → 즉시 채점 + 풀이 보기
import { useCallback, useMemo, useRef, useState } from 'react';
import { QTYPE_NAMES, generateQuestion, type QType, type Question } from '../../engine/question';
import { randomSeed } from '../../engine/rng';
import { SOLID_IDS, type SolidId } from '../../engine/solids';
import { buildRuleSet, useRecords, useSettings, type SetParams } from '../../store';
import { TypePic } from './PickerIcons';
import { ComboBadge } from '../game/GameUi';
import { useGame } from '../game/useGame';
import { LevelCards, SamplePreview, SolidChoices, familyOf } from './PracticePicker';
import { QuestionView } from './QuestionView';
import { RulePages, RuleSummary } from './RulePages';
import { Scratchpad } from './Scratchpad';

const TYPE_GROUPS: { title: string; items: [QType, string][] }[] = [
  {
    title: '입체 회전',
    items: [
      [1, '규칙 번호만 보고 돌린 결과 고르기'],
      [2, '돌린 뒤 한 면에 오는 그림 고르기'],
      [3, '전개도로 접은 도형이 맞는지 O/X'],
      [10, '처음과 나중을 보고 회전 순서 찾기'],
      [11, '규칙 번호와 내용 짝 맞추기'],
      [20, '정팔면체 한쪽 4면 돌리기, 그림 맞바꾸기, 그림 색 반전'],
    ],
  },
  {
    title: '전개도',
    items: [
      [4, '전개도를 접은 입체 고르기'],
      [5, '입체를 펼친 전개도 고르기'],
      [6, '맞은편에 오는 면 찾기'],
      [7, '접은 뒤 돌린 모습 고르기'],
    ],
  },
  {
    title: '쌓기나무',
    items: [
      [12, '규칙 번호만 보고 돌린 결과 고르기'],
      [13, '돌린 뒤의 모습 고르기'],
      [17, '두 덩어리를 붙인 뒤 돌린 모습 고르기'],
      [14, '돌려서 같은 것 찾기 (거울상 구별)'],
      [15, '앞·위·오른쪽에서 본 모양 고르기'],
      [16, '완성 모양을 만드는 나머지 조각 찾기'],
      [18, '앞·위·오른쪽 모양을 보고 쌓기나무 고르기'],
      [19, '바뀌기 전후를 보고 적용한 규칙 찾기'],
    ],
  },
  {
    title: '규칙 응용',
    items: [
      [21, '처음과 결과를 보고 빠진 규칙 번호 찾기'],
      [22, '조건에 따라 규칙을 골라 적용한 결과 고르기'],
    ],
  },
  {
    title: '평면 도형',
    items: [
      [8, '규칙 번호만 보고 바뀐 결과 고르기'],
      [9, '전후 그림을 보고 규칙 찾기'],
    ],
  },
];
const RULE_TYPES: QType[] = [1, 8, 11, 12, 20, 21, 22];

type RuleKind = 'solid' | 'radial' | 'block' | 'octa';
/** 유형마다 고를 수 있는 규칙 종류 */
const KINDS_FOR: Partial<Record<QType, RuleKind[]>> = { 11: ['solid', 'radial', 'block', 'octa'], 21: ['octa', 'radial', 'block'], 22: ['octa', 'radial'] };
const KIND_NAMES: Record<RuleKind, string> = { solid: '입체 회전', radial: '평면 도형', block: '쌓기나무', octa: '그림 정팔면체' };

export function maxLevel(type: QType): number {
  return type === 8 || type === 9 ? 4 : 5;
}

export function Practice() {
  const [type, setType] = useState<QType>(1);
  const [level, setLevel] = useState(1);
  const [solid, setSolid] = useState<SolidId | ''>('');
  const [ruleKind, setRuleKind] = useState<RuleKind>('solid');
  const [phase, setPhase] = useState<'config' | 'rules' | 'question'>('config');
  const [setParams, setSetParams] = useState<SetParams | null>(null);
  const [q, setQ] = useState<Question | null>(null);
  const [count, setCount] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showScratch, setShowScratch] = useState(true);
  const [score, setScore] = useState({ ok: 0, total: 0 });
  const t0 = useRef(0);
  const sideRef = useRef<HTMLDivElement>(null);
  const gameOn = useSettings((s) => s.gameOn);
  const game = useGame();
  const allowMirror = useSettings((s) => s.allowMirrorRules);
  const addAnswer = useRecords((s) => s.addAnswer);
  const addWrong = useRecords((s) => s.addWrong);

  const [sampleSeed, setSampleSeed] = useState(() => randomSeed());
  const ruleSet = useMemo(() => (setParams ? buildRuleSet(setParams) : null), [setParams]);
  const effType: QType = type === 8 ? 8 : type;
  const allowedKinds = KINDS_FOR[type];
  const effKind: RuleKind =
    type === 8 ? 'radial' : type === 12 ? 'block' : type === 20 ? 'octa' : allowedKinds ? (allowedKinds.includes(ruleKind) ? ruleKind : allowedKinds[0]) : 'solid';

  const newQuestion = useCallback(
    (sp: SetParams | null) => {
      const seed = randomSeed();
      const rs = sp ? buildRuleSet(sp) : undefined;
      const qq = generateQuestion({ type: effType, level, seed, ruleSet: rs, solidId: solid || undefined });
      setQ(qq);
      setSelected(null);
      setRevealed(false);
      setCount((c) => c + 1);
      t0.current = performance.now();
    },
    [effType, level, solid],
  );

  /** 규칙형 유형이면 규칙 세트 조건, 아니면 null */
  const ruleParams = (seed: number): SetParams | null => {
    if (!RULE_TYPES.includes(type)) return null;
    const kind = effKind;
    const lv = kind === 'radial' ? Math.min(4, level) : level;
    return kind === 'solid'
      ? { kind: 'solid', level: lv, seed, solidId: solid || undefined, allowMirror }
      : kind === 'block'
        ? { kind: 'block', level: lv, seed }
        : kind === 'octa'
          ? { kind: 'octa', level: lv, seed }
          : { kind: 'radial', level: lv, seed };
  };

  // 미리보기 문제에 쓸 규칙 세트 조건 (같은 조건이면 같은 예시)
  const sampleParams = useMemo(() => ruleParams(sampleSeed), [type, effKind, level, solid, allowMirror, sampleSeed]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    setScore({ ok: 0, total: 0 });
    setCount(0);
    const sp = ruleParams(randomSeed());
    if (sp) {
      setSetParams(sp);
      setPhase('rules');
    } else {
      setSetParams(null);
      newQuestion(null);
      setPhase('question');
    }
  };

  const answer = (i: number) => {
    if (revealed || !q) return;
    setSelected(i);
    setRevealed(true);
    const correct = i === q.answer;
    const timeMs = performance.now() - t0.current;
    setScore((s) => ({ ok: s.ok + (correct ? 1 : 0), total: s.total + 1 }));
    addAnswer({ ts: Date.now(), type: q.type, level: q.level, solidId: q.solidId, correct, timeMs, tag: q.options[i].tag, mode: 'practice' });
    if (!correct) addWrong({ type: q.type, level: q.level, seed: q.seed, solidId: (solid || undefined) as SolidId | undefined, setParams: setParams ?? undefined, tag: q.options[i].tag });
  };

  if (phase === 'config') {
    const showSolid = type !== 8 && type !== 9 && type < 12 && !(type === 11 && ruleKind !== 'solid');
    const solidChoices = SOLID_IDS.filter((id) => !([4, 5, 6, 7].includes(type) && (id === 'dodeca' || id === 'icosa' || (type === 6 && id === 'tetra'))));
    const desc = TYPE_GROUPS.flatMap((g) => g.items).find(([t]) => t === type)?.[1];
    const solidValue = solid && solidChoices.includes(solid) ? solid : '';
    return (
      <div className="pick-layout">
        <div className="panel">
          <h2>문제풀이</h2>
          <p className="lead">유형을 고르면 오른쪽에 예시가 나와요.</p>
          {gameOn && (
            <button className="ta-banner" onClick={() => (location.hash = 'timeattack')}>
              <span>⏱️</span>
              <b>60초 타임어택</b>
              <span className="muted small">쉬운 문제를 빠르게 연속으로</span>
            </button>
          )}
          <div className="type-groups">
            {TYPE_GROUPS.map((g) => (
              <div key={g.title} className="type-group">
                <h4>{g.title}</h4>
                {g.items.map(([t, d]) => (
                  <button
                    key={t}
                    title={d}
                    className={type === t ? 'type-item on' : 'type-item'}
                    onClick={() => {
                      setType(t);
                      setLevel((l) => Math.min(l, maxLevel(t)));
                      // 좁은 화면에서는 설정·예시가 아래에 있으므로 그쪽으로 내려 준다
                      if (window.innerWidth <= 900) requestAnimationFrame(() => sideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
                    }}
                  >
                    <TypePic type={t} />
                    <b>{QTYPE_NAMES[t]}</b>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="panel pick-side" ref={sideRef}>
          <div className="pick-title">
            <TypePic type={type} />
            <div>
              <h3>{QTYPE_NAMES[type]}</h3>
              <p className="muted">{desc}</p>
            </div>
          </div>
          {KINDS_FOR[type] && (
            <>
              <div className="field-label">규칙 종류</div>
              <div className="seg">
                {KINDS_FOR[type]!.map((k) => (
                  <button key={k} className={effKind === k ? 'on' : ''} onClick={() => setRuleKind(k)}>
                    {KIND_NAMES[k]}
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="field-label">레벨</div>
          <LevelCards family={familyOf(type, effKind)} max={maxLevel(type)} level={level} onPick={setLevel} />
          {showSolid && (
            <>
              <div className="field-label">도형</div>
              <SolidChoices choices={solidChoices} value={solidValue} level={level} onPick={setSolid} />
            </>
          )}
          <SamplePreview
            type={effType}
            level={level}
            solidId={solidValue || undefined}
            setParams={sampleParams}
            seed={sampleSeed}
            onShuffle={() => setSampleSeed(randomSeed())}
          />
          <div className="start-row">
            <button className="primary big" onClick={start}>
              Lv.{level} 시작하기
            </button>
          </div>
          <LevelGuide />
        </div>
      </div>
    );
  }

  if (phase === 'rules' && ruleSet) {
    return (
      <RulePages
        set={ruleSet}
        onStart={() => {
          newQuestion(setParams);
          setPhase('question');
        }}
      />
    );
  }

  if (!q) return null;
  return (
    <div>
      <div className="toolbar">
        <button onClick={() => setPhase('config')}>← 유형 선택</button>
        <span>
          {QTYPE_NAMES[q.type]} · 레벨 {q.level}
        </span>
        <span className="spacer" />
        {gameOn && <ComboBadge combo={game.combo} />}
        <span className="muted">
          {score.total}문제 중 {score.ok}개 맞힘
        </span>
        {ruleSet && (
          <button onClick={() => setShowRules((s) => !s)}>{showRules ? '규칙 닫기' : '규칙 보기'}</button>
        )}
        {q.scratch && <button onClick={() => setShowScratch((s) => !s)}>{showScratch ? '돌려보기 닫기' : '직접 돌려보기'}</button>}
        
      </div>
      {showRules && ruleSet && <RuleSummary set={ruleSet} />}
      <div className={showScratch && q.scratch ? 'practice-grid' : ''}>
        <div style={{ minWidth: 0 }}>
          <QuestionView key={`${q.seed}-${count}`} q={q} number={count} selected={selected} onSelect={answer} revealed={revealed} />
          {revealed && (
            <div className="next-row">
              <button className="primary big" onClick={() => newQuestion(setParams)}>
                다음 문제
              </button>
              {ruleSet && (
                <button
                  onClick={() => {
                    start();
                  }}
                >
                  규칙 새로 받기
                </button>
              )}
            </div>
          )}

        </div>
        {showScratch && q.scratch && <Scratchpad q={q} ruleSet={ruleSet} revealed={revealed} />}
      </div>
    </div>
  );
}

export function LevelGuide() {
  return (
    <details className="guide">
      <summary>레벨별로 무엇이 나오나요?</summary>
      <table>
        <thead>
          <tr>
            <th>레벨</th>
            <th>입체</th>
            <th>평면 방사형</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>1</td><td>정육면체, 한 번 회전, 90°만</td><td>다트판 4칸, 전체 회전과 색 바꿈</td></tr>
          <tr><td>2</td><td>정육면체, 2~3번, 180°와 굴리기</td><td>6·8칸, 층 회전, 층 색 바꿈</td></tr>
          <tr><td>3</td><td>정팔면체, 꼭짓점 축과 면 축</td><td>사각·육각·삼각 과녁, 뒤집기, 그림 이동</td></tr>
          <tr><td>4</td><td>정십이면체, 72°와 144°</td><td>꽃잎형, 조건이 붙은 색 바꿈</td></tr>
          <tr><td>5</td><td>여러 도형 섞음, 3~5번, 거울상 보기 많음, 시간 짧음</td><td></td></tr>
          <tr><td colSpan={3} className="muted">그림 정팔면체: 레벨 1은 위쪽 4면 돌리기와 그림 색 반전, 2부터 아래쪽·오른쪽·왼쪽 4면, 3부터 앞쪽·뒤쪽 4면과 그림 맞바꾸기가 나와요. 그림 맞바꾸기는 레벨 4부터 맞붙은 면 대신 정반대편 면과 바꾸는 것으로도 나와요.</td></tr>
          <tr><td colSpan={3} className="muted">쌓기나무: 레벨이 오를수록 블록 수가 4개에서 8개로 늘고, 앞·오른쪽 축, 180°, 넘어뜨리기, 거울 규칙이 차례로 더해져요.</td></tr>
        </tbody>
      </table>
    </details>
  );
}
