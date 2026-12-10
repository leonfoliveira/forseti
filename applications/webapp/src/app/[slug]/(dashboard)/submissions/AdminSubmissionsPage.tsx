import React from "react";

import { AdminDashboardSlice } from "@/app/_lib/store/slice/dashboard/AdminDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";

export function AdminSubmissionsPage() {
  const members = useAppSelector((state) => state.adminDashboard.members);
  const submissions = useAppSelector(
    (state) => state.adminDashboard.submissions,
  );
  const problems = useAppSelector((state) => state.adminDashboard.problems);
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
        dispatch(AdminDashboardSlice.actions.mergeSubmission(submission));
      }}
      onResubmitAll={(
        submissions: SubmissionWithCodeAndExecutionsResponseDTO[],
      ) => {
        dispatch(AdminDashboardSlice.actions.mergeSubmissionBatch(submissions));
      }}
    />
  );
}
