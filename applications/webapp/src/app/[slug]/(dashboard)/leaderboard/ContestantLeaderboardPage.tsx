import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";

export function ContestantLeaderboardPage() {
  const members = useAppSelector((state) => state.contestantDashboard.members);
  const problems = useAppSelector(
    (state) => state.contestantDashboard.problems,
  );
  const leaderboard = useAppSelector(
    (state) => state.contestantDashboard.leaderboard,
  );

  return (
    <LeaderboardPage
      members={members}
      problems={problems}
      leaderboard={leaderboard}
    />
  );
}
