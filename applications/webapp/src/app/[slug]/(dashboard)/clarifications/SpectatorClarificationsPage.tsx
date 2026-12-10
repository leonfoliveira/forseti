import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";

export function SpectatorClarificationsPage() {
  const members = useAppSelector((state) => state.spectatorDashboard.members);
  const problems = useAppSelector((state) => state.spectatorDashboard.problems);
  const clarifications = useAppSelector(
    (state) => state.spectatorDashboard.clarifications,
  );

  return (
    <ClarificationsPage
      members={members}
      problems={problems}
      clarifications={clarifications}
    />
  );
}
