import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { StaffDashboardSlice } from "@/app/_lib/store/slice/dashboard/StaffDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";
import { Composition } from "@/config/composition";

export function StaffPrintRequestsPage() {
  const members = useAppSelector((state) => state.staffDashboard.members);
  const printRequests = useAppSelector(
    (state) => state.staffDashboard.printRequests,
  );
  const dispatch = useAppDispatch();

  const hasMore = useAppSelector(
    (state) => state.staffDashboard.hasMore?.printRequests,
  );
  const loadMore = useLoadMore(
    printRequests,
    (contestId, before) =>
      Composition.printRequestReader.list(contestId, before),
    (items) =>
      dispatch(
        StaffDashboardSlice.actions.appendPage({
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
          StaffDashboardSlice.actions.mergePrintRequest(updatedPrintRequest),
        );
      }}
    />
  );
}
