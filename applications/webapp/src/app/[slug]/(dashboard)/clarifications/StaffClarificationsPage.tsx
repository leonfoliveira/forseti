import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { StaffDashboardSlice } from "@/app/_lib/store/slice/dashboard/StaffDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { Composition } from "@/config/composition";

export function StaffClarificationsPage() {
  const members = useAppSelector((state) => state.staffDashboard.members);
  const problems = useAppSelector((state) => state.staffDashboard.problems);
  const clarifications = useAppSelector(
    (state) => state.staffDashboard.clarifications,
  );

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.staffDashboard.hasMore?.clarifications,
  );
  const loadMore = useLoadMore(
    clarifications,
    (contestId, before) =>
      Composition.clarificationReader.list(contestId, before),
    (items) =>
      dispatch(
        StaffDashboardSlice.actions.appendPage({
          list: "clarifications",
          items,
        }),
      ),
  );

  return (
    <ClarificationsPage
      hasMore={hasMore}
      onLoadMore={loadMore}
      members={members}
      problems={problems}
      clarifications={clarifications}
    />
  );
}
