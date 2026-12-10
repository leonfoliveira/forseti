import { useAppSelector } from "@/app/_lib/store/Store";
import { AdminSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/AdminSubmissionsPage";
import { AuditorSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/AuditorSubmissionsPage";
import { ContestantSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/ContestantSubmissionsPage";
import { JudgeSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/JudgeSubmissionsPage";
import { SpectatorSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/SpectatorSubmissionsPage";
import { StaffSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/StaffSubmissionsPage";
import { MemberType } from "@/domain/enumerate/MemberType";

/**
 * Page displaying the submissions for the contest.
 */
export default function SubmissionsPage() {
  const session = useAppSelector((state) => state.session);

  switch (session?.member.type) {
    case MemberType.ROOT:
    case MemberType.ADMIN:
      return <AdminSubmissionsPage />;
    case MemberType.JUDGE:
      return <JudgeSubmissionsPage />;
    case MemberType.AUDITOR:
      return <AuditorSubmissionsPage />;
    case MemberType.STAFF:
      return <StaffSubmissionsPage />;
    case MemberType.CONTESTANT:
    case MemberType.UNOFFICIAL_CONTESTANT:
      return <ContestantSubmissionsPage />;
    default:
      return <SpectatorSubmissionsPage />;
  }
}
