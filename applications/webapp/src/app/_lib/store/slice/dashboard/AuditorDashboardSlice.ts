import { createSlice } from "@reduxjs/toolkit";

import { Composition } from "@/config/composition";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { AuditorDashboardResponseDTO } from "@/port/dto/response/dashboard/AuditorDashboardResponseDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { LeaderboardUtil } from "@/util/LeaderboardUtil";
import { DashboardPage, HasMore, PaginationUtil } from "@/util/PaginationUtil";

export type AuditorDashboardState = AuditorDashboardResponseDTO & {
  hasMore?: HasMore;
};

/**
 * A page of one of the paginated lists of the auditor dashboard.
 */
export type AuditorDashboardPage = DashboardPage<
  AuditorDashboardState,
  | "submissions"
  | "announcements"
  | "clarifications"
  | "printRequests"
  | "balloons"
>;

/**
 * Redux slice for the auditor dashboard data.
 */
export const AuditorDashboardSlice = createSlice({
  name: "auditorDashboard",
  initialState: {} as unknown as AuditorDashboardState,
  reducers: {
    set(state, action: { payload: AuditorDashboardResponseDTO }) {
      return {
        ...action.payload,
        hasMore: PaginationUtil.hasMoreOf(action.payload),
      };
    },
    appendPage(state, action: { payload: AuditorDashboardPage }) {
      PaginationUtil.appendPage(state, action.payload);
    },
    reset() {
      return {} as unknown as AuditorDashboardState;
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
    setContest(state, action: { payload: ContestResponseDTO }) {
      state.contest = action.payload;
    },
    freeze(state, action: { payload: ContestResponseDTO }) {
      state.contest = action.payload;
      state.frozenLeaderboard = state.leaderboard;
    },
    unfreeze(
      state,
      action: {
        payload: {
          contest: ContestResponseDTO;
          leaderboard: LeaderboardResponseDTO;
          submissions: SubmissionWithCodeAndExecutionsResponseDTO[];
        };
      },
    ) {
      state.contest = action.payload.contest;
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
