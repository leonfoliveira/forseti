import { useAppSelector } from "@/app/_lib/store/Store";
import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";

export function AuditorPrintRequestsPage() {
  const members = useAppSelector((state) => state.auditorDashboard.members);
  const printRequests = useAppSelector(
    (state) => state.auditorDashboard.printRequests,
  );

  return <PrintRequestsPage members={members} printRequests={printRequests} />;
}
