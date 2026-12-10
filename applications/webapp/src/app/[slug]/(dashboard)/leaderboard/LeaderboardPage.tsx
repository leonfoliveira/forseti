import { useAppSelector } from "@/app/_lib/store/Store";
import { AdminLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/AdminLeaderboardPage";
import { AuditorLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/AuditorLeaderboardPage";
import { ContestantLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/ContestantLeaderboardPage";
import { JudgeLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/JudgeLeaderboardPage";
import { SpectatorLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/SpectatorLeaderboardPage";
import { StaffLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/StaffLeaderboardPage";
import { MemberType } from "@/domain/enumerate/MemberType";

/**
 * Page displaying the leaderboard for the contest.
 */
export default function LeaderboardPage() {
  const session = useAppSelector((state) => state.session);

  switch (session?.member.type) {
    case MemberType.ROOT:
    case MemberType.ADMIN:
      return <AdminLeaderboardPage />;
    case MemberType.JUDGE:
      return <JudgeLeaderboardPage />;
    case MemberType.AUDITOR:
      return <AuditorLeaderboardPage />;
    case MemberType.STAFF:
      return <StaffLeaderboardPage />;
    case MemberType.CONTESTANT:
    case MemberType.UNOFFICIAL_CONTESTANT:
      return <ContestantLeaderboardPage />;
    default:
      return <SpectatorLeaderboardPage />;
  }
}
