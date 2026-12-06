// 성장 탭: 레벨·칭호, 오늘의 퀘스트, 배지 모음, XP 얻는 법
import { TITLES, XP, xpForLevel } from '../../engine/game';
import { taRank } from '../../engine/timeAttack';
import { useTimeAttack } from '../../store';
import { useGame } from './useGame';
import { XpBar } from './GameUi';

export function Growth({ onPractice, onTimeAttack }: { onPractice: () => void; onTimeAttack: () => void }) {
  const g = useGame();
  const taBest = useTimeAttack((s) => s.runs.reduce((m, r) => Math.max(m, r.score), 0));
  const next = TITLES.find((t) => t.from > g.level.level);
  const earned = g.badges.filter((b) => b.earned).length;
  const questsDone = g.quests.filter((q) => q.done).length;
  return (
    <div className="growth">
      <section className="panel level-hero">
        <div className="level-ring" aria-hidden="true">
          <span>Lv.</span>
          <b>{g.level.level}</b>
        </div>
        <div className="level-main">
          <h2>{g.level.title}</h2>
          <XpBar into={g.level.into} need={g.level.need} />
          <p className="muted small">
            다음 레벨까지 <b>{g.level.need - g.level.into} XP</b> · 지금까지 {g.totalXp.toLocaleString()} XP · 오늘 +{g.todayXp} XP
          </p>
          {next && (
            <p className="muted small">
              Lv.{next.from}이 되면 칭호 「{next.title}」 ({(xpForLevel(next.from) - g.totalXp).toLocaleString()} XP 남음)
            </p>
          )}
          {g.bestCombo > 0 && <p className="muted small">최고 연속 정답 {g.bestCombo}개</p>}
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <h3>오늘의 퀘스트</h3>
          <span className="muted small">
            {questsDone}/{g.quests.length} 완료 · 하나에 +{XP.quest} XP, 모두 끝내면 +{XP.allQuests} XP 더
          </span>
        </div>
        <ul className="quests">
          {g.quests.map((q) => (
            <li key={q.kind} className={q.done ? 'quest done' : 'quest'}>
              <span className="quest-check">{q.done ? '✓' : ''}</span>
              <span className="quest-title">{q.title}</span>
              <span className="quest-bar">
                <XpBar into={q.progress} need={q.target} thin />
              </span>
              <span className="quest-num">
                {q.progress}/{q.target}
              </span>
            </li>
          ))}
        </ul>
        {questsDone < g.quests.length && (
          <button className="primary" onClick={onPractice}>
            문제 풀러 가기
          </button>
        )}
      </section>

      <section className="panel ta-card">
        <span className="ta-card-icon">⏱️</span>
        <div>
          <h3>60초 타임어택</h3>
          <p className="muted small">{taBest > 0 ? `내 최고 기록 ${taBest}점 ${taRank(taBest).icon} ${taRank(taBest).name}` : '60초 안에 몇 문제나 맞힐 수 있을까요?'}</p>
        </div>
        <button className="primary" onClick={onTimeAttack}>
          도전하기
        </button>
      </section>

      <section className="panel">
        <div className="section-head">
          <h3>배지</h3>
          <span className="muted small">
            {earned}/{g.badges.length}개 모음
          </span>
        </div>
        <div className="badge-grid">
          {g.badges.map((b) => (
            <div key={b.id} className={b.earned ? 'badge-card earned' : 'badge-card'} title={b.desc}>
              <span className="badge-icon">{b.icon}</span>
              <b>{b.name}</b>
              <span className="muted small">{b.desc}</span>
              {!b.earned && (
                <span className="badge-progress">
                  <XpBar into={b.progress} need={b.target} thin />
                  <small>
                    {b.progress}/{b.target}
                  </small>
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      <details className="panel guide">
        <summary>XP는 어떻게 얻나요?</summary>
        <ul className="muted small">
          <li>정답 +{XP.base} XP, 레벨이 1 오를 때마다 +{XP.perLevel}</li>
          <li>20초 안에 맞히면 +{XP.fast}, 40초 안이면 +{XP.quick}. 실전모드 정답은 +{XP.exam}</li>
          <li>연속으로 맞히면 콤보 배수가 0.1씩 올라 최대 2배. 틀리거나 30분 넘게 쉬면 끊겨요</li>
          <li>틀려도 +{XP.wrong} XP. 하루 목표를 채우면 +{XP.dailyGoal} XP</li>
        </ul>
      </details>
    </div>
  );
}
