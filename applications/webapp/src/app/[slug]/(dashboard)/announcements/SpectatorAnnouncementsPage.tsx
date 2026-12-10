import React from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";

export function SpectatorAnnouncementsPage() {
  const members = useAppSelector((state) => state.spectatorDashboard.members);
  const announcements = useAppSelector(
    (state) => state.spectatorDashboard.announcements,
  );

  return <AnnouncementsPage members={members} announcements={announcements} />;
}
