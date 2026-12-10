import React from "react";

import { AdminDashboardSlice } from "@/app/_lib/store/slice/dashboard/AdminDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";

export function AdminClarificationsPage() {
  const members = useAppSelector((state) => state.adminDashboard.members);
  const problems = useAppSelector((state) => state.adminDashboard.problems);
  const clarifications = useAppSelector(
    (state) => state.adminDashboard.clarifications,
  );
  const dispatch = useAppDispatch();

  return (
    <ClarificationsPage
      members={members}
      problems={problems}
      clarifications={clarifications}
      onAnswer={(clarification: ClarificationResponseDTO) => {
        dispatch(AdminDashboardSlice.actions.mergeClarification(clarification));
      }}
      onPublish={(clarification: ClarificationResponseDTO) => {
        dispatch(AdminDashboardSlice.actions.mergeClarification(clarification));
      }}
    />
  );
}
