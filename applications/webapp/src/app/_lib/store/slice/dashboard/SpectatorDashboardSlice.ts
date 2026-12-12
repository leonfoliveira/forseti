import { createSlice } from "@reduxjs/toolkit";

import { Composition } from "@/config/composition";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { SpectatorDashboardResponseDTO } from "@/port/dto/response/dashboard/SpectatorDashboardResponseDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";
import { LeaderboardUtil } from "@/util/LeaderboardUtil";
import { DashboardPage, HasMore, PaginationUtil } from "@/util/PaginationUtil";

export type SpectatorDashboardState = SpectatorDashboardResponseDTO & {
  hasMore?: HasMore;
};

/**
 * A page of one of the paginated lists of the spectator dashboard.
 */
export type SpectatorDashboardPage = DashboardPage<
  SpectatorDashboardState,
  "submissions" | "announcements" | "clarifications"
>;

/**
 * Redux slice for the spectator dashboard data.
 */
export const SpectatorDashboardSlice = createSlice({
  name: "spectatorDashboard",
  initialState: {} as unknown as SpectatorDashboardState,
  reducers: {
    set(state, action: { payload: SpectatorDashboardResponseDTO }) {
      return {
        ...action.payload,
        hasMore: PaginationUtil.hasMoreOf(action.payload),
      };
    },
    appendPage(state, action: { payload: SpectatorDashboardPage }) {
      PaginationUtil.appendPage(state, action.payload);
    },
    reset() {
      return {} as unknown as SpectatorDashboardState;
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
    mergeSubmission(state, action: { payload: SubmissionResponseDTO }) {
      state.submissions = PaginationUtil.merge(
        state.submissions,
        action.payload,
        state.hasMore?.submissions,
      );
    },
    mergeSubmissionBatch(state, action: { payload: SubmissionResponseDTO[] }) {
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
    setContest(state, action: { payload: ContestResponseDTO }) {
      state.contest = action.payload;
    },
    freeze(state, action: { payload: ContestResponseDTO }) {
      state.contest = action.payload;
    },
    unfreeze(
      state,
      action: {
        payload: {
          contest: ContestResponseDTO;
          leaderboard: LeaderboardResponseDTO;
          submissions: SubmissionResponseDTO[];
        };
      },
    ) {
      state.contest = action.payload.contest;
      state.leaderboard = action.payload.leaderboard;
      state.submissions = PaginationUtil.mergeBatch(
        state.submissions,
        action.payload.submissions,
        state.hasMore?.submissions,
      );
    },
  },
});
