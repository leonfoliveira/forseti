import React from "react";

import { JudgeDashboardSlice } from "@/app/_lib/store/slice/dashboard/JudgeDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";

export function JudgeSubmissionsPage() {
  const members = useAppSelector((state) => state.judgeDashboard.members);
  const submissions = useAppSelector(
    (state) => state.judgeDashboard.submissions,
  );
  const problems = useAppSelector((state) => state.judgeDashboard.problems);
  const dispatch = useAppDispatch();

  return (
    <SubmissionsPage
      members={members}
      submissions={submissions}
      problems={problems}
      canViewExecutions
      canDownloadAny
      warnPendingJudging
      onEdit={(submission: SubmissionWithCodeAndExecutionsResponseDTO) => {
        dispatch(JudgeDashboardSlice.actions.mergeSubmission(submission));
      }}
    />
  );
}
