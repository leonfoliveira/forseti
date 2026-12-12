import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { JudgeDashboardSlice } from "@/app/_lib/store/slice/dashboard/JudgeDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { Composition } from "@/config/composition";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";

export function JudgeClarificationsPage() {
  const members = useAppSelector((state) => state.judgeDashboard.members);
  const problems = useAppSelector((state) => state.judgeDashboard.problems);
  const clarifications = useAppSelector(
    (state) => state.judgeDashboard.clarifications,
  );
  const dispatch = useAppDispatch();

  const hasMore = useAppSelector(
    (state) => state.judgeDashboard.hasMore?.clarifications,
  );
  const loadMore = useLoadMore(
    clarifications,
    (contestId, before) =>
      Composition.clarificationReader.list(contestId, before),
    (items) =>
      dispatch(
        JudgeDashboardSlice.actions.appendPage({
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
      onAnswer={(clarification: ClarificationResponseDTO) => {
        dispatch(JudgeDashboardSlice.actions.mergeClarification(clarification));
      }}
      onPublish={(clarification: ClarificationResponseDTO) => {
        dispatch(JudgeDashboardSlice.actions.mergeClarification(clarification));
      }}
    />
  );
}
