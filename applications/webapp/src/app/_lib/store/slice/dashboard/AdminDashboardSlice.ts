import { createSlice } from "@reduxjs/toolkit";

import { Composition } from "@/config/composition";
import { MemberType } from "@/domain/enumerate/MemberType";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestWithMembersAndProblemsResponseDTO } from "@/port/dto/response/contest/ContestWithMembersAndProblemsResponseDTO";
import { AdminDashboardResponseDTO } from "@/port/dto/response/dashboard/AdminDashboardResponseDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { LeaderboardUtil } from "@/util/LeaderboardUtil";
import { DashboardPage, HasMore, PaginationUtil } from "@/util/PaginationUtil";

export type AdminDashboardState = AdminDashboardResponseDTO & {
  hasMore?: HasMore;
};

/**
 * A page of one of the paginated lists of the admin dashboard.
 */
export type AdminDashboardPage = DashboardPage<
  AdminDashboardState,
  | "submissions"
  | "announcements"
  | "clarifications"
  | "printRequests"
  | "balloons"
>;

/**
 * Stores a contest that carries its members and problems, splitting them into the dashboard lists.
 * Global members (ROOT) are not part of the contest, so the ones already in the list are kept.
 * The lists are left untouched when the payload does not carry them.
 */
type ContestPayload =
  ContestResponseDTO | ContestWithMembersAndProblemsResponseDTO;

function applyContest(state: AdminDashboardState, payload: ContestPayload) {
  const { members, problems, ...contest } =
    payload as Partial<ContestWithMembersAndProblemsResponseDTO> &
      ContestResponseDTO;
  state.contest = contest;
  if (members) {
    const globalMembers = (state.members ?? []).filter(
      (member) => member.type === MemberType.ROOT,
    );
    state.members = [...globalMembers, ...members];
  }
  if (problems) {
    state.problems = problems;
  }
}

/**
 * Redux slice for the admin dashboard data.
 */
export const AdminDashboardSlice = createSlice({
  name: "adminDashboard",
  initialState: {} as unknown as AdminDashboardState,
  reducers: {
    set(state, action: { payload: AdminDashboardResponseDTO }) {
      return {
        ...action.payload,
        hasMore: PaginationUtil.hasMoreOf(action.payload),
      };
    },
    appendPage(state, action: { payload: AdminDashboardPage }) {
      PaginationUtil.appendPage(state, action.payload);
    },
    reset() {
      return {} as unknown as AdminDashboardState;
    },
    setContest(state, action: { payload: ContestPayload }) {
      applyContest(state, action.payload);
    },
    setLeaderboard(state, action: { payload: LeaderboardResponseDTO }) {
      state.leaderboard = action.payload;
    },
    mergeLeaderboard(state, action: { payload: LeaderboardCellResponseDTO }) {
      state.leaderboard = LeaderboardUtil.merge(
        state.leaderboard,
        action.payload,
        { contestStartAt: state.contest.startAt, members: state.members },
        Composition.logger,
      );
    },
    mergeFrozenLeaderboard(
      state,
      action: { payload: LeaderboardCellResponseDTO },
    ) {
      state.frozenLeaderboard = LeaderboardUtil.merge(
        state.frozenLeaderboard,
        action.payload,
        { contestStartAt: state.contest.startAt, members: state.members },
        Composition.logger,
      );
    },
    mergeSubmission(
      state,
      action: { payload: SubmissionWithCodeAndExecutionsResponseDTO },
    ) {
      state.submissions = PaginationUtil.merge(
        state.submissions,
        action.payload,
        state.hasMore?.submissions,
      );
    },
    mergeSubmissionBatch(
      state,
      action: { payload: SubmissionWithCodeAndExecutionsResponseDTO[] },
    ) {
      state.submissions = PaginationUtil.mergeBatch(
        state.submissions,
        action.payload,
        state.hasMore?.submissions,
      );
    },
    mergeAnnouncement(state, action: { payload: AnnouncementResponseDTO }) {
      state.announcements = PaginationUtil.merge(
        state.announcements,
        action.payload,
        state.hasMore?.announcements,
      );
    },
    mergeClarification(state, action: { payload: ClarificationResponseDTO }) {
      state.clarifications = PaginationUtil.merge(
        state.clarifications,
        action.payload,
        state.hasMore?.clarifications,
      );
    },
    freeze(state, action: { payload: ContestPayload }) {
      applyContest(state, action.payload);
      state.frozenLeaderboard = state.leaderboard;
    },
    unfreeze(
      state,
      action: {
        payload: {
          contest: ContestPayload;
          leaderboard: LeaderboardResponseDTO;
          submissions: SubmissionWithCodeAndExecutionsResponseDTO[];
        };
      },
    ) {
      applyContest(state, action.payload.contest);
      state.leaderboard = action.payload.leaderboard;
      // Unfreezing reveals everything, so the frozen leaderboard now matches the live one
      state.frozenLeaderboard = action.payload.leaderboard;
      state.submissions = PaginationUtil.mergeBatch(
        state.submissions,
        action.payload.submissions,
        state.hasMore?.submissions,
      );
    },
    mergePrintRequest(state, action: { payload: PrintRequestResponseDTO }) {
      state.printRequests = PaginationUtil.merge(
        state.printRequests,
        action.payload,
        state.hasMore?.printRequests,
      );
    },
    mergeBalloon(state, action: { payload: BalloonResponseDTO }) {
      state.balloons = PaginationUtil.merge(
        state.balloons,
        action.payload,
        state.hasMore?.balloons,
      );
    },
  },
});
