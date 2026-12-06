// 풀이 기록 → 게임 요약 (XP·레벨·콤보·퀘스트·배지). 기록이 바뀔 때마다 다시 계산한다.
import { useMemo } from 'react';
import { gameSummary, type GameSummary } from '../../engine/game';
import { useRecords, useSettings } from '../../store';

export function useGame(): GameSummary {
  const answers = useRecords((s) => s.answers);
  const wrong = useRecords((s) => s.wrong);
  const dailyGoal = useSettings((s) => s.dailyGoal);
  return useMemo(() => gameSummary(answers, { dailyGoal, retries: wrong }), [answers, wrong, dailyGoal]);
}
