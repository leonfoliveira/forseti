import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { AuditorDashboardSlice } from "@/app/_lib/store/slice/dashboard/AuditorDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";
import { Composition } from "@/config/composition";

export function AuditorPrintRequestsPage() {
  const members = useAppSelector((state) => state.auditorDashboard.members);
  const printRequests = useAppSelector(
    (state) => state.auditorDashboard.printRequests,
  );

  const dispatch = useAppDispatch();
  const hasMore = useAppSelector(
    (state) => state.auditorDashboard.hasMore?.printRequests,
  );
  const loadMore = useLoadMore(
    printRequests,
    (contestId, before) =>
      Composition.printRequestReader.list(contestId, before),
    (items) =>
      dispatch(
        AuditorDashboardSlice.actions.appendPage({
          list: "printRequests",
          items,
        }),
      ),
  );

  return (
    <PrintRequestsPage
      hasMore={hasMore}
      onLoadMore={loadMore}
      members={members}
      printRequests={printRequests}
    />
  );
}
