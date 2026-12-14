import { createSlice } from "@reduxjs/toolkit";

import { Composition } from "@/config/composition";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { StaffDashboardResponseDTO } from "@/port/dto/response/dashboard/StaffDashboardResponseDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";
import { LeaderboardUtil } from "@/util/LeaderboardUtil";
import { DashboardPage, HasMore, PaginationUtil } from "@/util/PaginationUtil";

export type StaffDashboardState = StaffDashboardResponseDTO & {
  hasMore?: HasMore;
};

/**
 * A page of one of the paginated lists of the staff dashboard.
 */
export type StaffDashboardPage = DashboardPage<
  StaffDashboardState,
  | "submissions"
  | "announcements"
  | "clarifications"
  | "printRequests"
  | "balloons"
>;

/**
 * Redux slice for the staff dashboard data.
 */
export const StaffDashboardSlice = createSlice({
  name: "staffDashboard",
  initialState: {} as unknown as StaffDashboardState,
  reducers: {
    set(state, action: { payload: StaffDashboardResponseDTO }) {
      return {
        ...action.payload,
        hasMore: PaginationUtil.hasMoreOf(action.payload),
      };
    },
    appendPage(state, action: { payload: StaffDashboardPage }) {
      PaginationUtil.appendPage(state, action.payload);
    },
    reset() {
      return {} as unknown as StaffDashboardState;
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
    mergeSubmission(state, action: { payload: SubmissionWithCodeResponseDTO }) {
      state.submissions = PaginationUtil.merge(
        state.submissions,
        action.payload,
        state.hasMore?.submissions,
      );
    },
    mergeSubmissionBatch(
      state,
      action: { payload: SubmissionWithCodeResponseDTO[] },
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
          submissions: SubmissionWithCodeResponseDTO[];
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
