import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { SpectatorDashboardSlice } from "@/app/_lib/store/slice/dashboard/SpectatorDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { Composition } from "@/config/composition";

export function SpectatorClarificationsPage() {
  const members = useAppSelector((state) => state.spectatorDashboard.members);
  const problems = useAppSelector((state) => state.spectatorDashboard.problems);
  const clarifications = useAppSelector(
    (state) => state.spectatorDashboard.clarifications,
  );

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.spectatorDashboard.hasMore?.clarifications,
  );
  const loadMore = useLoadMore(
    clarifications,
    (contestId, before) =>
      Composition.clarificationReader.list(contestId, before),
    (items) =>
      dispatch(
        SpectatorDashboardSlice.actions.appendPage({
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
