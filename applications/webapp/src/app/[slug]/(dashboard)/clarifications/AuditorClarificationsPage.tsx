import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { AuditorDashboardSlice } from "@/app/_lib/store/slice/dashboard/AuditorDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { Composition } from "@/config/composition";

export function AuditorClarificationsPage() {
  const members = useAppSelector((state) => state.auditorDashboard.members);
  const problems = useAppSelector((state) => state.auditorDashboard.problems);
  const clarifications = useAppSelector(
    (state) => state.auditorDashboard.clarifications,
  );

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.auditorDashboard.hasMore?.clarifications,
  );
  const loadMore = useLoadMore(
    clarifications,
    (contestId, before) =>
      Composition.clarificationReader.list(contestId, before),
    (items) =>
      dispatch(
        AuditorDashboardSlice.actions.appendPage({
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
