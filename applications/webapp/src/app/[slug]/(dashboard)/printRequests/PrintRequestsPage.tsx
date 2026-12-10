import { Navigate } from "react-router-dom";

import { useAppSelector } from "@/app/_lib/store/Store";
import { AdminPrintRequestsPage } from "@/app/[slug]/(dashboard)/printRequests/AdminPrintRequestsPage";
import { AuditorPrintRequestsPage } from "@/app/[slug]/(dashboard)/printRequests/AuditorPrintRequestsPage";
import { ContestantPrintRequestsPage } from "@/app/[slug]/(dashboard)/printRequests/ContestantPrintRequestsPage";
import { StaffPrintRequestsPage } from "@/app/[slug]/(dashboard)/printRequests/StaffPrintRequestsPage";
import NotFoundPage from "@/app/error/NotFoundPage";
import { routes } from "@/config/routes";
import { MemberType } from "@/domain/enumerate/MemberType";

export default function PrintRequestsPage() {
  const session = useAppSelector((state) => state.session);
  const contest = useAppSelector((state) => state.contest);

  if (!contest.settings.isPrintRequestEnabled) {
    return <NotFoundPage />;
  }

  switch (session?.member.type) {
    case MemberType.ROOT:
    case MemberType.ADMIN:
      return <AdminPrintRequestsPage />;
    case MemberType.AUDITOR:
      return <AuditorPrintRequestsPage />;
    case MemberType.STAFF:
      return <StaffPrintRequestsPage />;
    case MemberType.CONTESTANT:
    case MemberType.UNOFFICIAL_CONTESTANT:
      return <ContestantPrintRequestsPage />;
    default:
      return <Navigate to={routes.FORBIDDEN} />;
  }
}
