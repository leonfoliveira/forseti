import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";

export function AuditorClarificationsPage() {
  const members = useAppSelector((state) => state.auditorDashboard.members);
  const problems = useAppSelector((state) => state.auditorDashboard.problems);
  const clarifications = useAppSelector(
    (state) => state.auditorDashboard.clarifications,
  );

  return (
    <ClarificationsPage
      members={members}
      problems={problems}
      clarifications={clarifications}
    />
  );
}
