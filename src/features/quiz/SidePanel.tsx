// 문제 옆 판: 직접 돌려보기와 Claude 대화를 탭으로 오간다. 탭을 바꿔도 대화와 돌리던 모양은 그대로 남는다.
import { useState } from 'react';
import type { Question } from '../../engine/question';
import type { RuleSet } from '../../engine/rules';
import { Chat } from '../chat/Chat';
import { Scratchpad } from './Scratchpad';

export type SideTab = 'scratch' | 'chat';

export function SidePanel({
  q,
  ruleSet,
  selected,
  revealed,
  scratch = true,
  tab,
  onTab,
}: {
  q: Question;
  ruleSet?: RuleSet | null;
  selected: number | null;
  revealed: boolean;
  /** 직접 돌려보기를 같이 보일지 (실전모드·오답노트는 대화만) */
  scratch?: boolean;
  tab?: SideTab;
  onTab?: (t: SideTab) => void;
}) {
  const [own, setOwn] = useState<SideTab>('scratch');
  const hasScratch = scratch && !!q.scratch;
  const cur: SideTab = hasScratch ? (tab ?? own) : 'chat';
  const pick = onTab ?? setOwn;
  return (
    <aside className="side-panel">
      {hasScratch ? (
        <div className="side-tabs" role="tablist">
          {(['scratch', 'chat'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={cur === t} className={cur === t ? 'on' : ''} onClick={() => pick(t)}>
              {t === 'scratch' ? '직접 돌려보기' : 'Claude에게 묻기'}
            </button>
          ))}
        </div>
      ) : (
        <h3 className="side-title">Claude에게 묻기</h3>
      )}
      {hasScratch && (
        <div hidden={cur !== 'scratch'}>
          <Scratchpad q={q} ruleSet={ruleSet} revealed={revealed} />
        </div>
      )}
      <div hidden={cur !== 'chat'}>
        <Chat q={q} ruleSet={ruleSet} selected={selected} revealed={revealed} />
      </div>
    </aside>
  );
}
