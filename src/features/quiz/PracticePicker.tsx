// 문제풀이 고르기: 레벨 카드(그림으로 무엇이 바뀌는지), 도형 고르기, 고른 조건의 예시 문제 미리보기
import { useMemo, type ReactNode } from 'react';
import { generateQuestion, optionMark, type QType } from '../../engine/question';
import { SOLID_LEVELS } from '../../engine/rules';
import { SOLID_NAMES, type SolidId } from '../../engine/solids';
import { buildRuleSet, type SetParams } from '../../store';
import { FigureView } from '../../ui/FigureView';
import { RuleBadge } from '../../ui/Parts';
import { BlocksPic, DartPic, OctaPicIcon, SolidPic, Stars, Turns } from './PickerIcons';

export type Family = 'solid' | 'net' | 'radial' | 'block' | 'octa';

/** 레벨 설명이 어떤 도형 계열을 따르는지 */
export function familyOf(type: QType, ruleKind: 'solid' | 'radial' | 'block' | 'octa'): Family {
  if (type === 11 || type === 21 || type === 22) return ruleKind;
  if (type === 8 || type === 9) return 'radial';
  if (type === 20) return 'octa';
  if (type >= 12 && type <= 19) return 'block';
  if (type >= 4 && type <= 7) return 'net';
  return 'solid';
}

const solids = (ids: SolidId[]) => (
  <span className="pic-group">
    {ids.map((id) => (
      <SolidPic key={id} id={id} size={ids.length > 2 ? 18 : 24} />
    ))}
  </span>
);

/** 레벨마다: 그림 + 아주 짧은 말 */
function levelCard(f: Family, lv: number): { pic: ReactNode; text: string } {
  switch (f) {
    case 'solid': {
      const c = SOLID_LEVELS[lv];
      const text = ['90°만', '180°·굴리기', '꼭짓점·면 축', '72°·144°', '섞어서·거울상·빨리'][lv - 1];
      return { pic: <>{solids(c.solids)}<Turns min={c.steps[0]} max={c.steps[1]} /></>, text };
    }
    case 'net':
      return {
        pic: solids(lv >= 3 ? ['cube', 'octa'] : ['cube']),
        text: ['쉬운 보기', '헷갈리는 보기', '정팔면체 추가', '더 헷갈리게', '가장 어렵게'][lv - 1],
      };
    case 'radial':
      return {
        pic: <DartPic sectors={[4, 8, 6, 6][lv - 1]} shape={(['circle', 'circle', 'poly', 'petal'] as const)[lv - 1]} />,
        text: ['4칸·전체 회전', '층별 회전', '뒤집기·그림 이동', '조건 색 바꿈'][lv - 1],
      };
    case 'block':
      return { pic: <BlocksPic n={lv + 3} size={24} />, text: ['위 축만', '앞·오른쪽 축', '180°', '넘어뜨리기', '거울'][lv - 1] };
    case 'octa':
      return {
        pic: <><OctaPicIcon size={26} /><Turns min={[1, 2, 2, 3, 3][lv - 1]} max={[2, 2, 3, 3, 4][lv - 1]} /></>,
        text: ['위 4면·색 반전', '+아래·좌우', '+앞뒤·맞바꾸기', '+반대편과 바꾸기', '그림 6개'][lv - 1],
      };
  }
}

export function LevelCards({ family, max, level, onPick }: { family: Family; max: number; level: number; onPick: (l: number) => void }) {
  return (
    <div className="level-cards" role="radiogroup" aria-label="레벨">
      {Array.from({ length: max }, (_, i) => i + 1).map((lv) => {
        const c = levelCard(family, lv);
        return (
          <button key={lv} role="radio" aria-checked={level === lv} className={level === lv ? 'level-card on' : 'level-card'} onClick={() => onPick(lv)}>
            <span className="lv-head">
              <b>Lv.{lv}</b>
              <Stars n={lv} max={max} />
            </span>
            <span className="lv-pic">{c.pic}</span>
            <span className="lv-text">{c.text}</span>
          </button>
        );
      })}
    </div>
  );
}

export function SolidChoices({ choices, value, level, onPick }: { choices: SolidId[]; value: SolidId | ''; level: number; onPick: (s: SolidId | '') => void }) {
  const auto = SOLID_LEVELS[level]?.solids.filter((s) => choices.includes(s)) ?? ['cube'];
  return (
    <div className="solid-cards">
      <button className={value === '' ? 'solid-card on' : 'solid-card'} onClick={() => onPick('')} title="레벨에 맞는 도형이 나와요">
        <span className="pic-group">{auto.map((id) => <SolidPic key={id} id={id} size={30} />)}</span>
        <span>레벨에 맞게</span>
      </button>
      {choices.map((id) => (
        <button key={id} className={value === id ? 'solid-card on' : 'solid-card'} onClick={() => onPick(id)}>
          <SolidPic id={id} size={30} />
          <span>{SOLID_NAMES[id]}</span>
        </button>
      ))}
    </div>
  );
}

/** 지금 고른 조건으로 실제 문제를 하나 만들어 작게 보여 준다 */
export function SamplePreview({ type, level, solidId, setParams, seed, onShuffle }: { type: QType; level: number; solidId?: SolidId; setParams: SetParams | null; seed: number; onShuffle: () => void }) {
  const q = useMemo(() => {
    try {
      return generateQuestion({ type, level, seed, solidId, ruleSet: setParams ? buildRuleSet(setParams) : undefined });
    } catch {
      return null;
    }
  }, [type, level, solidId, setParams, seed]);
  if (!q) return null;
  const textOpts = q.options.some((o) => o.figure.kind === 'text' || o.figure.kind === 'ox');
  return (
    <div className="sample">
      <div className="sample-head">
        <b>이렇게 나와요</b>
        <button className="link" onClick={onShuffle}>
          다른 예시
        </button>
      </div>
      <p className="sample-prompt">{q.prompt}</p>
      <div className="sample-stem">
        {q.stem.map((f, i) => (
          <FigureView key={i} fig={f} size={q.stem.length > 1 ? 90 : 110} />
        ))}
        {q.seq && (
          <span className="seq">
            {q.seq.map((id, i) => (
              <span key={i}>
                {i > 0 && <span className="seq-arrow">→</span>}
                {id === 0 ? <span className="rule-badge rule-q">?</span> : <RuleBadge id={id} />}
              </span>
            ))}
          </span>
        )}
      </div>
      <div className={textOpts ? 'sample-opts text' : 'sample-opts'}>
        {q.options.map((o, i) => (
          <span key={i} className="sample-opt">
            <span className="opt-mark">{optionMark(i)}</span>
            <FigureView fig={o.figure} size={o.figure.kind === 'solid' || o.figure.kind === 'octa' ? 72 : 60} />
          </span>
        ))}
      </div>
    </div>
  );
}
