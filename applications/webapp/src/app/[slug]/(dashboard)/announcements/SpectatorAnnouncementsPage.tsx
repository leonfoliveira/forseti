import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { SpectatorDashboardSlice } from "@/app/_lib/store/slice/dashboard/SpectatorDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { Composition } from "@/config/composition";

export function SpectatorAnnouncementsPage() {
  const members = useAppSelector((state) => state.spectatorDashboard.members);
  const announcements = useAppSelector(
    (state) => state.spectatorDashboard.announcements,
  );

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.spectatorDashboard.hasMore?.announcements,
  );
  const loadMore = useLoadMore(
    announcements,
    (contestId, before) =>
      Composition.announcementReader.list(contestId, before),
    (items) =>
      dispatch(
        SpectatorDashboardSlice.actions.appendPage({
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
