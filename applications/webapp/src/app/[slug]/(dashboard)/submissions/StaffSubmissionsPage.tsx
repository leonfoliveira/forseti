import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { StaffDashboardSlice } from "@/app/_lib/store/slice/dashboard/StaffDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { Composition } from "@/config/composition";

export function StaffSubmissionsPage() {
  const members = useAppSelector((state) => state.staffDashboard.members);
  const submissions = useAppSelector(
    (state) => state.staffDashboard.submissions,
  );
  const problems = useAppSelector((state) => state.staffDashboard.problems);

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.staffDashboard.hasMore?.submissions,
  );
  const loadMore = useLoadMore(
    submissions,
    Composition.submissionReader.listWithCode.bind(
      Composition.submissionReader,
    ),
    (items) =>
      dispatch(
        StaffDashboardSlice.actions.appendPage({ list: "submissions", items }),
      ),
  );

  return (
    <SubmissionsPage
      hasMore={hasMore}
      onLoadMore={loadMore}
      members={members}
      submissions={submissions}
      problems={problems}
      canDownloadAny
    />
  );
}
