import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { AdminDashboardSlice } from "@/app/_lib/store/slice/dashboard/AdminDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";
import { Composition } from "@/config/composition";

export function AdminPrintRequestsPage() {
  const members = useAppSelector((state) => state.adminDashboard.members);
  const printRequests = useAppSelector(
    (state) => state.adminDashboard.printRequests,
  );
  const dispatch = useAppDispatch();

  const hasMore = useAppSelector(
    (state) => state.adminDashboard.hasMore?.printRequests,
  );
  const loadMore = useLoadMore(
    printRequests,
    (contestId, before) =>
      Composition.printRequestReader.list(contestId, before),
    (items) =>
      dispatch(
        AdminDashboardSlice.actions.appendPage({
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
      canUpdate
      onUpdate={(updatedPrintRequest) => {
        dispatch(
          AdminDashboardSlice.actions.mergePrintRequest(updatedPrintRequest),
        );
      }}
    />
  );
}
