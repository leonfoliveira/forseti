import { Navigate } from "react-router-dom";

import { useAppSelector } from "@/app/_lib/store/Store";
import { AdminBalloonsPage } from "@/app/[slug]/(dashboard)/balloons/AdminBalloonsPage";
import { AuditorBalloonsPage } from "@/app/[slug]/(dashboard)/balloons/AuditorBalloonsPage";
import { StaffBalloonsPage } from "@/app/[slug]/(dashboard)/balloons/StaffBalloonsPage";
import NotFoundPage from "@/app/error/NotFoundPage";
import { routes } from "@/config/routes";
import { MemberType } from "@/domain/enumerate/MemberType";

export default function BalloonsPage() {
  const session = useAppSelector((state) => state.session);
  const contest = useAppSelector((state) => state.contest);

  if (!contest.settings.isBalloonEnabled) {
    return <NotFoundPage />;
  }

  switch (session?.member.type) {
    case MemberType.ROOT:
    case MemberType.ADMIN:
      return <AdminBalloonsPage />;
    case MemberType.STAFF:
      return <StaffBalloonsPage />;
    case MemberType.AUDITOR:
      return <AuditorBalloonsPage />;
    default:
      return <Navigate to={routes.FORBIDDEN} />;
  }
}
