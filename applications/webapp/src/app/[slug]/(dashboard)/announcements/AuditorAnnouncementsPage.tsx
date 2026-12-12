import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { AuditorDashboardSlice } from "@/app/_lib/store/slice/dashboard/AuditorDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { Composition } from "@/config/composition";

export function AuditorAnnouncementsPage() {
  const members = useAppSelector((state) => state.auditorDashboard.members);
  const announcements = useAppSelector(
    (state) => state.auditorDashboard.announcements,
  );

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.auditorDashboard.hasMore?.announcements,
  );
  const loadMore = useLoadMore(
    announcements,
    (contestId, before) =>
      Composition.announcementReader.list(contestId, before),
    (items) =>
      dispatch(
        AuditorDashboardSlice.actions.appendPage({
          list: "announcements",
          items,
        }),
      ),
  );

  return (
    <AnnouncementsPage
      hasMore={hasMore}
      onLoadMore={loadMore}
      members={members}
      announcements={announcements}
    />
  );
}
