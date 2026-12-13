import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { AuditorDashboardSlice } from "@/app/_lib/store/slice/dashboard/AuditorDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { BalloonsPage } from "@/app/[slug]/(dashboard)/_common/balloons/BalloonsPage";
import { Composition } from "@/config/composition";

export function AuditorBalloonsPage() {
  const members = useAppSelector((state) => state.auditorDashboard.members);
  const problems = useAppSelector((state) => state.auditorDashboard.problems);
  const balloons = useAppSelector((state) => state.auditorDashboard.balloons);
  const hasMore = useAppSelector(
    (state) => state.auditorDashboard.hasMore?.balloons,
  );
  const dispatch = useAppDispatch();

  const loadMore = useLoadMore(
    balloons,
    (contestId, before) => Composition.balloonReader.list(contestId, before),
    (items) =>
      dispatch(
        AuditorDashboardSlice.actions.appendPage({ list: "balloons", items }),
      ),
  );

  return (
    <BalloonsPage
      members={members}
      problems={problems}
      balloons={balloons}
      hasMore={hasMore}
      onLoadMore={loadMore}
    />
  );
}
