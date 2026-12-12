import React from "react";

import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { JudgeDashboardSlice } from "@/app/_lib/store/slice/dashboard/JudgeDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { Composition } from "@/config/composition";

export function JudgeAnnouncementsPage() {
  const members = useAppSelector((state) => state.judgeDashboard.members);
  const announcements = useAppSelector(
    (state) => state.judgeDashboard.announcements,
  );

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.judgeDashboard.hasMore?.announcements,
  );
  const loadMore = useLoadMore(
    announcements,
    (contestId, before) =>
      Composition.announcementReader.list(contestId, before),
    (items) =>
      dispatch(
        JudgeDashboardSlice.actions.appendPage({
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
