import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { SpectatorDashboardSlice } from "@/app/_lib/store/slice/dashboard/SpectatorDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { Composition } from "@/config/composition";

export function SpectatorSubmissionsPage() {
  const members = useAppSelector((state) => state.spectatorDashboard.members);
  const submissions = useAppSelector(
    (state) => state.spectatorDashboard.submissions,
  );
  const problems = useAppSelector((state) => state.spectatorDashboard.problems);

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.spectatorDashboard.hasMore?.submissions,
  );
  const loadMore = useLoadMore(
    submissions,
    (contestId, before) => Composition.submissionReader.list(contestId, before),
    (items) =>
      dispatch(
        SpectatorDashboardSlice.actions.appendPage({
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
    />
  );
}
