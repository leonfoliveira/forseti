import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { ContestantDashboardSlice } from "@/app/_lib/store/slice/dashboard/ContestantDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { Composition } from "@/config/composition";

export function ContestantAnnouncementsPage() {
  const members = useAppSelector((state) => state.contestantDashboard.members);
  const announcements = useAppSelector(
    (state) => state.contestantDashboard.announcements,
  );

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.contestantDashboard.hasMore?.announcements,
  );
  const loadMore = useLoadMore(
    announcements,
    (contestId, before) =>
      Composition.announcementReader.list(contestId, before),
    (items) =>
      dispatch(
        ContestantDashboardSlice.actions.appendPage({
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
