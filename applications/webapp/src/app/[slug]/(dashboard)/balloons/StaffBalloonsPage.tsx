import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { StaffDashboardSlice } from "@/app/_lib/store/slice/dashboard/StaffDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { BalloonsPage } from "@/app/[slug]/(dashboard)/_common/balloons/BalloonsPage";
import { Composition } from "@/config/composition";

export function StaffBalloonsPage() {
  const members = useAppSelector((state) => state.staffDashboard.members);
  const problems = useAppSelector((state) => state.staffDashboard.problems);
  const balloons = useAppSelector((state) => state.staffDashboard.balloons);
  const hasMore = useAppSelector(
    (state) => state.staffDashboard.hasMore?.balloons,
  );
  const dispatch = useAppDispatch();

  const loadMore = useLoadMore(
    balloons,
    (contestId, before) => Composition.balloonReader.list(contestId, before),
    (items) =>
      dispatch(
        StaffDashboardSlice.actions.appendPage({ list: "balloons", items }),
      ),
  );

  return (
    <BalloonsPage
      members={members}
      problems={problems}
      balloons={balloons}
      hasMore={hasMore}
      onLoadMore={loadMore}
      onDeliver={(balloon) =>
        dispatch(StaffDashboardSlice.actions.mergeBalloon(balloon))
      }
    />
  );
}
