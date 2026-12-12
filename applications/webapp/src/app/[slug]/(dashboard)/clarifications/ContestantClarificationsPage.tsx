import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { ContestantDashboardSlice } from "@/app/_lib/store/slice/dashboard/ContestantDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { Composition } from "@/config/composition";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";

export function ContestantClarificationsPage() {
  const members = useAppSelector((state) => state.contestantDashboard.members);
  const problems = useAppSelector(
    (state) => state.contestantDashboard.problems,
  );
  const clarifications = useAppSelector(
    (state) => state.contestantDashboard.clarifications,
  );
  const dispatch = useAppDispatch();

  const hasMore = useAppSelector(
    (state) => state.contestantDashboard.hasMore?.clarifications,
  );
  const loadMore = useLoadMore(
    clarifications,
    (contestId, before) =>
      Composition.clarificationReader.list(contestId, before),
    (items) =>
      dispatch(
        ContestantDashboardSlice.actions.appendPage({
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
      onCreate={(clarification: ClarificationResponseDTO) => {
        dispatch(
          ContestantDashboardSlice.actions.mergeClarification(clarification),
        );
      }}
    />
  );
}
