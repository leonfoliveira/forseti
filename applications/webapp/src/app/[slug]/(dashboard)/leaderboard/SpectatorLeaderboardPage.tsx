import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";

export function SpectatorLeaderboardPage() {
  const members = useAppSelector((state) => state.spectatorDashboard.members);
  const problems = useAppSelector((state) => state.spectatorDashboard.problems);
  const leaderboard = useAppSelector(
    (state) => state.spectatorDashboard.leaderboard,
  );

  return (
    <LeaderboardPage
      members={members}
      problems={problems}
      leaderboard={leaderboard}
    />
  );
}
