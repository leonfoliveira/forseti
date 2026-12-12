import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { AdminDashboardSlice } from "@/app/_lib/store/slice/dashboard/AdminDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { Composition } from "@/config/composition";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";

export function AdminSubmissionsPage() {
  const members = useAppSelector((state) => state.adminDashboard.members);
  const submissions = useAppSelector(
    (state) => state.adminDashboard.submissions,
  );
  const problems = useAppSelector((state) => state.adminDashboard.problems);
  const dispatch = useAppDispatch();

  const hasMore = useAppSelector(
    (state) => state.adminDashboard.hasMore?.submissions,
  );
  const loadMore = useLoadMore(
    submissions,
    (contestId, before) =>
      Composition.submissionReader.listFull(contestId, before),
    (items) =>
      dispatch(
        AdminDashboardSlice.actions.appendPage({ list: "submissions", items }),
      ),
  );

  return (
    <SubmissionsPage
      hasMore={hasMore}
      onLoadMore={loadMore}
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
