import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { AuditorDashboardSlice } from "@/app/_lib/store/slice/dashboard/AuditorDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { Composition } from "@/config/composition";

export function AuditorSubmissionsPage() {
  const members = useAppSelector((state) => state.auditorDashboard.members);
  const submissions = useAppSelector(
    (state) => state.auditorDashboard.submissions,
  );
  const problems = useAppSelector((state) => state.auditorDashboard.problems);

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.auditorDashboard.hasMore?.submissions,
  );
  const loadMore = useLoadMore(
    submissions,
    (contestId, before) =>
      Composition.submissionReader.listFull(contestId, before),
    (items) =>
      dispatch(
        AuditorDashboardSlice.actions.appendPage({
          list: "submissions",
          items,
        }),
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
    />
  );
}
