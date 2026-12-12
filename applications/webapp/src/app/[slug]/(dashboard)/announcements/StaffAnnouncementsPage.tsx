import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { StaffDashboardSlice } from "@/app/_lib/store/slice/dashboard/StaffDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { Composition } from "@/config/composition";

export function StaffAnnouncementsPage() {
  const members = useAppSelector((state) => state.staffDashboard.members);
  const announcements = useAppSelector(
    (state) => state.staffDashboard.announcements,
  );

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.staffDashboard.hasMore?.announcements,
  );
  const loadMore = useLoadMore(
    announcements,
    (contestId, before) =>
      Composition.announcementReader.list(contestId, before),
    (items) =>
      dispatch(
        StaffDashboardSlice.actions.appendPage({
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
