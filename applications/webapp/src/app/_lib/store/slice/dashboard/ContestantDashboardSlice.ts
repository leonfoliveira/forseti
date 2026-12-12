import { createSlice } from "@reduxjs/toolkit";

import { Composition } from "@/config/composition";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestantDashboardResponseDTO } from "@/port/dto/response/dashboard/ContestantDashboardResponseDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";
import { LeaderboardUtil } from "@/util/LeaderboardUtil";
import { DashboardPage, HasMore, PaginationUtil } from "@/util/PaginationUtil";

export type ContestantDashboardState = ContestantDashboardResponseDTO & {
  hasMore?: HasMore;
};

/**
 * A page of one of the paginated lists of the contestant dashboard.
 */
export type ContestantDashboardPage = DashboardPage<
  ContestantDashboardState,
  | "submissions"
  | "memberSubmissions"
  | "announcements"
  | "clarifications"
  | "printRequests"
>;

/**
 * Redux slice for the contestant dashboard data.
 */
export const ContestantDashboardSlice = createSlice({
  name: "contestantDashboard",
  initialState: {} as unknown as ContestantDashboardState,
  reducers: {
    set(state, action: { payload: ContestantDashboardResponseDTO }) {
      return {
        ...action.payload,
        hasMore: PaginationUtil.hasMoreOf(action.payload),
      };
    },
    appendPage(state, action: { payload: ContestantDashboardPage }) {
      PaginationUtil.appendPage(state, action.payload);
    },
    reset() {
      return {} as unknown as ContestantDashboardState;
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
    mergeMemberSubmission(
      state,
      action: { payload: SubmissionWithCodeResponseDTO },
    ) {
      state.memberSubmissions = PaginationUtil.merge(
        state.memberSubmissions,
        action.payload,
        state.hasMore?.memberSubmissions,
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
    mergePrintRequest(state, action: { payload: PrintRequestResponseDTO }) {
      state.printRequests = PaginationUtil.merge(
        state.printRequests,
        action.payload,
        state.hasMore?.printRequests,
      );
    },
  },
});
