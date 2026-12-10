import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";

export function JudgeLeaderboardPage() {
  const members = useAppSelector((state) => state.judgeDashboard.members);
  const problems = useAppSelector((state) => state.judgeDashboard.problems);
  const leaderboard = useAppSelector(
    (state) => state.judgeDashboard.leaderboard,
  );
  const frozenLeaderboard = useAppSelector(
    (state) => state.judgeDashboard.frozenLeaderboard,
  );

  return (
    <LeaderboardPage
      members={members}
      problems={problems}
      leaderboard={leaderboard}
      frozenLeaderboard={frozenLeaderboard}
    />
  );
}
