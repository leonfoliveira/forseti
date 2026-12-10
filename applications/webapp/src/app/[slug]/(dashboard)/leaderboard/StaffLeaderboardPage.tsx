import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";

export function StaffLeaderboardPage() {
  const members = useAppSelector((state) => state.staffDashboard.members);
  const problems = useAppSelector((state) => state.staffDashboard.problems);
  const leaderboard = useAppSelector(
    (state) => state.staffDashboard.leaderboard,
  );
  const frozenLeaderboard = useAppSelector(
    (state) => state.staffDashboard.frozenLeaderboard,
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
