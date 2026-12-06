// 게임 요소 화면 조각: 상단 레벨 칩, XP·레벨업·배지·퀘스트 알림, 연습 중 콤보 표시
import { useEffect, useRef, useState } from 'react';
import { comboMultiplier, type GameSummary } from '../../engine/game';

export function XpBar({ into, need, thin }: { into: number; need: number; thin?: boolean }) {
  return (
    <span className={thin ? 'xp-track thin' : 'xp-track'} role="progressbar" aria-valuemin={0} aria-valuemax={need} aria-valuenow={into}>
      <span style={{ width: `${Math.min(100, (into / need) * 100)}%` }} />
    </span>
  );
}

/** 상단: Lv.3 + 작은 XP 막대 */
export function LevelChip({ g, onClick }: { g: GameSummary; onClick: () => void }) {
  return (
    <button className="level-chip" onClick={onClick} title={`${g.level.title} · 다음 레벨까지 ${g.level.need - g.level.into} XP`}>
      <b>Lv.{g.level.level}</b>
      <XpBar into={g.level.into} need={g.level.need} thin />
    </button>
  );
}

/** 연습 중: 🔥 5연속 ×1.4 */
export function ComboBadge({ combo }: { combo: number }) {
  if (combo < 2) return null;
  return (
    <span key={combo} className={combo >= 10 ? 'combo hot' : 'combo'} title="연속 정답이면 얻는 XP가 늘어나요 (최대 2배)">
      🔥 {combo}연속 <small>×{comboMultiplier(combo).toFixed(1)}</small>
    </span>
  );
}

interface Toast {
  id: number;
  kind: 'xp' | 'level' | 'badge' | 'quest';
  text: string;
  sub?: string;
}

/**
 * 기록이 바뀌어 게임 요약이 달라지면 알림을 띄운다.
 * 처음 화면을 열 때는 띄우지 않고, 그 뒤에 늘어난 것만 알린다.
 */
export function GameToasts({ g, quiet }: { g: GameSummary; quiet?: boolean }) {
  // quiet: 타임어택처럼 빨리 푸는 화면 — 문제마다 뜨는 +XP는 빼고, 나머지는 아래쪽에 띄운다
  const quietRef = useRef(quiet);
  quietRef.current = quiet;
  const prev = useRef<GameSummary | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  useEffect(() => {
    const p = prev.current;
    prev.current = g;
    if (!p) return;
    const add: Toast[] = [];
    const push = (t: Omit<Toast, 'id'>) => add.push({ ...t, id: nextId.current++ });
    if (g.totalXp > p.totalXp && !quietRef.current) push({ kind: 'xp', text: `+${g.totalXp - p.totalXp} XP` });
    if (g.level.level > p.level.level) push({ kind: 'level', text: `레벨 업! Lv.${g.level.level}`, sub: g.level.title !== p.level.title ? `새 칭호: ${g.level.title}` : g.level.title });
    const had = new Set(p.badges.filter((b) => b.earned).map((b) => b.id));
    for (const b of g.badges) if (b.earned && !had.has(b.id)) push({ kind: 'badge', text: `${b.icon} 배지 획득: ${b.name}`, sub: b.desc });
    if (g.today === p.today) {
      g.quests.forEach((q, i) => {
        if (q.done && !p.quests[i]?.done) push({ kind: 'quest', text: `✅ 퀘스트 완료: ${q.title}`, sub: g.quests.every((x) => x.done) ? '오늘 퀘스트를 모두 끝냈어요!' : undefined });
      });
    }
    if (!add.length) return;
    setToasts((ts) => [...ts, ...add]);
    for (const t of add) {
      setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== t.id)), t.kind === 'xp' ? 1600 : 4200);
    }
  }, [g]);

  if (!toasts.length) return null;
  return (
    <div className={quiet ? 'game-toasts low' : 'game-toasts'} aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`game-toast ${t.kind}`}>
          <b>{t.text}</b>
          {t.sub && <span>{t.sub}</span>}
        </div>
      ))}
    </div>
  );
}
