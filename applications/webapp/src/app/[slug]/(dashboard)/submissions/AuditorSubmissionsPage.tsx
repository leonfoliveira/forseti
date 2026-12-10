import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";

export function AuditorSubmissionsPage() {
  const members = useAppSelector((state) => state.auditorDashboard.members);
  const submissions = useAppSelector(
    (state) => state.auditorDashboard.submissions,
  );
  const problems = useAppSelector((state) => state.auditorDashboard.problems);

  return (
    <SubmissionsPage
      members={members}
      submissions={submissions}
      problems={problems}
      canViewExecutions
      canDownloadAny
    />
  );
}
