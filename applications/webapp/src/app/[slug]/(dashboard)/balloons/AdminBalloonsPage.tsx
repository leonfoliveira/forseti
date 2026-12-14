import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { AdminDashboardSlice } from "@/app/_lib/store/slice/dashboard/AdminDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { BalloonsPage } from "@/app/[slug]/(dashboard)/_common/balloons/BalloonsPage";
import { Composition } from "@/config/composition";

export function AdminBalloonsPage() {
  const members = useAppSelector((state) => state.adminDashboard.members);
  const problems = useAppSelector((state) => state.adminDashboard.problems);
  const balloons = useAppSelector((state) => state.adminDashboard.balloons);
  const hasMore = useAppSelector(
    (state) => state.adminDashboard.hasMore?.balloons,
  );
  const dispatch = useAppDispatch();

  const loadMore = useLoadMore(
    balloons,
    (contestId, before) => Composition.balloonReader.list(contestId, before),
    (items) =>
      dispatch(
        AdminDashboardSlice.actions.appendPage({ list: "balloons", items }),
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
        dispatch(AdminDashboardSlice.actions.mergeBalloon(balloon))
      }
    />
  );
}
