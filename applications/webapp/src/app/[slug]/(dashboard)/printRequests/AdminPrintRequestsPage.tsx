import { AdminDashboardSlice } from "@/app/_lib/store/slice/dashboard/AdminDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";

export function AdminPrintRequestsPage() {
  const members = useAppSelector((state) => state.adminDashboard.members);
  const printRequests = useAppSelector(
    (state) => state.adminDashboard.printRequests,
  );
  const dispatch = useAppDispatch();

  return (
    <PrintRequestsPage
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
