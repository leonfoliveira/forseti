import { useMemo } from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { SettingsPage } from "@/app/[slug]/(dashboard)/_common/settings/SettingsPage";
import { MemberType } from "@/domain/enumerate/MemberType";
import { ContestWithMembersAndProblemsResponseDTO } from "@/port/dto/response/contest/ContestWithMembersAndProblemsResponseDTO";

/**
 * Displays the admin settings page for a contest.
 * Allows administrators to configure contest settings, manage problems, and members.
 */
export function AdminSettingsPage() {
  const contest = useAppSelector((state) => state.adminDashboard.contest);
  const members = useAppSelector((state) => state.adminDashboard.members);
  const problems = useAppSelector((state) => state.adminDashboard.problems);
  const leaderboard = useAppSelector(
    (state) => state.adminDashboard.leaderboard,
  );

  // The dashboard lists also hold global members (ROOT), which are not part of the contest settings
  const contestWithMembersAndProblems =
    useMemo<ContestWithMembersAndProblemsResponseDTO>(
      () => ({
        ...contest,
        members: members.filter((member) => member.type !== MemberType.ROOT),
        problems,
      }),
      [contest, members, problems],
    );

  return (
    <SettingsPage
      contest={contestWithMembersAndProblems}
      leaderboard={leaderboard}
    />
  );
}
