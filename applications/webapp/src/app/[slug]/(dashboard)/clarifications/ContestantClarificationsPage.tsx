import React from "react";

import { ContestantDashboardSlice } from "@/app/_lib/store/slice/dashboard/ContestantDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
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

  return (
    <ClarificationsPage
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
