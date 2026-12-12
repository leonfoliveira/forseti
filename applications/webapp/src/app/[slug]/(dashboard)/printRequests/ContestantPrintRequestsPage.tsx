import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { ContestantDashboardSlice } from "@/app/_lib/store/slice/dashboard/ContestantDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";
import { Composition } from "@/config/composition";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";

export function ContestantPrintRequestsPage() {
  const members = useAppSelector((state) => state.contestantDashboard.members);
  const printRequests = useAppSelector(
    (state) => state.contestantDashboard.printRequests,
  );
  const dispatch = useAppDispatch();

  const hasMore = useAppSelector(
    (state) => state.contestantDashboard.hasMore?.printRequests,
  );
  const loadMore = useLoadMore(
    printRequests,
    (contestId, before) =>
      Composition.printRequestReader.list(contestId, before),
    (items) =>
      dispatch(
        ContestantDashboardSlice.actions.appendPage({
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
      onCreate={(printRequest: PrintRequestResponseDTO) => {
        dispatch(
          ContestantDashboardSlice.actions.mergePrintRequest(printRequest),
        );
      }}
    />
  );
}
