import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";

export function StaffClarificationsPage() {
  const members = useAppSelector((state) => state.staffDashboard.members);
  const problems = useAppSelector((state) => state.staffDashboard.problems);
  const clarifications = useAppSelector(
    (state) => state.staffDashboard.clarifications,
  );

  return (
    <ClarificationsPage
      members={members}
      problems={problems}
      clarifications={clarifications}
    />
  );
}
