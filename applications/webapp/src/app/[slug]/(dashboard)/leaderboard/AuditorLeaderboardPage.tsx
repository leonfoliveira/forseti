import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";

export function AuditorLeaderboardPage() {
  const members = useAppSelector((state) => state.auditorDashboard.members);
  const problems = useAppSelector((state) => state.auditorDashboard.problems);
  const leaderboard = useAppSelector(
    (state) => state.auditorDashboard.leaderboard,
  );
  const frozenLeaderboard = useAppSelector(
    (state) => state.auditorDashboard.frozenLeaderboard,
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
