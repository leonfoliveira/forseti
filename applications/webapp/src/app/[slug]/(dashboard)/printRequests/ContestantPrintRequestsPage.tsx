import { ContestantDashboardSlice } from "@/app/_lib/store/slice/dashboard/ContestantDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";

export function ContestantPrintRequestsPage() {
  const members = useAppSelector((state) => state.contestantDashboard.members);
  const printRequests = useAppSelector(
    (state) => state.contestantDashboard.printRequests,
  );
  const dispatch = useAppDispatch();

  return (
    <PrintRequestsPage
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
