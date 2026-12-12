import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { AdminDashboardSlice } from "@/app/_lib/store/slice/dashboard/AdminDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { Composition } from "@/config/composition";

export function AdminAnnouncementsPage() {
  const members = useAppSelector((state) => state.adminDashboard.members);
  const announcements = useAppSelector(
    (state) => state.adminDashboard.announcements,
  );
  const dispatch = useAppDispatch();

  const hasMore = useAppSelector(
    (state) => state.adminDashboard.hasMore?.announcements,
  );
  const loadMore = useLoadMore(
    announcements,
    (contestId, before) =>
      Composition.announcementReader.list(contestId, before),
    (items) =>
      dispatch(
        AdminDashboardSlice.actions.appendPage({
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
      onCreate={(announcement) =>
        dispatch(AdminDashboardSlice.actions.mergeAnnouncement(announcement))
      }
    />
  );
}
