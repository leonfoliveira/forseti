import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";

export function AuditorAnnouncementsPage() {
  const members = useAppSelector((state) => state.auditorDashboard.members);
  const announcements = useAppSelector(
    (state) => state.auditorDashboard.announcements,
  );

  return <AnnouncementsPage members={members} announcements={announcements} />;
}
