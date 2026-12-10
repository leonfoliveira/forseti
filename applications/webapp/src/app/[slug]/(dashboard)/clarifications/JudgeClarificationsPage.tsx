import React from "react";

import { JudgeDashboardSlice } from "@/app/_lib/store/slice/dashboard/JudgeDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";

export function JudgeClarificationsPage() {
  const members = useAppSelector((state) => state.judgeDashboard.members);
  const problems = useAppSelector((state) => state.judgeDashboard.problems);
  const clarifications = useAppSelector(
    (state) => state.judgeDashboard.clarifications,
  );
  const dispatch = useAppDispatch();

  return (
    <ClarificationsPage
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
