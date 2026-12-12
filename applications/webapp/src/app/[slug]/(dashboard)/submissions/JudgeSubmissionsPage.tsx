import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { JudgeDashboardSlice } from "@/app/_lib/store/slice/dashboard/JudgeDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { Composition } from "@/config/composition";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";

export function JudgeSubmissionsPage() {
  const members = useAppSelector((state) => state.judgeDashboard.members);
  const submissions = useAppSelector(
    (state) => state.judgeDashboard.submissions,
  );
  const problems = useAppSelector((state) => state.judgeDashboard.problems);
  const dispatch = useAppDispatch();

  const hasMore = useAppSelector(
    (state) => state.judgeDashboard.hasMore?.submissions,
  );
  const loadMore = useLoadMore(
    submissions,
    (contestId, before) =>
      Composition.submissionReader.listFull(contestId, before),
    (items) =>
      dispatch(
        JudgeDashboardSlice.actions.appendPage({ list: "submissions", items }),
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
        dispatch(JudgeDashboardSlice.actions.mergeSubmission(submission));
      }}
    />
  );
}
