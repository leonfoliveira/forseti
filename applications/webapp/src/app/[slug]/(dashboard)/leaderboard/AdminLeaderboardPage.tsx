import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";

export function AdminLeaderboardPage() {
  const members = useAppSelector((state) => state.adminDashboard.members);
  const problems = useAppSelector((state) => state.adminDashboard.problems);
  const leaderboard = useAppSelector(
    (state) => state.adminDashboard.leaderboard,
  );
  const frozenLeaderboard = useAppSelector(
    (state) => state.adminDashboard.frozenLeaderboard,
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
