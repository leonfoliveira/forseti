import { createSlice } from "@reduxjs/toolkit";

import { Composition } from "@/config/composition";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { JudgeDashboardResponseDTO } from "@/port/dto/response/dashboard/JudgeDashboardResponseDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { EntityUtil } from "@/util/EntityUtil";
import { LeaderboardUtil } from "@/util/LeaderboardUtil";

export type JudgeDashboardState = JudgeDashboardResponseDTO;

/**
 * Redux slice for the judge dashboard data.
 */
export const JudgeDashboardSlice = createSlice({
  name: "judgeDashboard",
  initialState: {} as unknown as JudgeDashboardState,
  reducers: {
    set(state, action: { payload: JudgeDashboardResponseDTO }) {
      return action.payload;
    },
    reset() {
      return {} as unknown as JudgeDashboardState;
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
      state.submissions = EntityUtil.merge(state.submissions, action.payload);
    },
    mergeAnnouncement(state, action: { payload: AnnouncementResponseDTO }) {
      state.announcements = EntityUtil.merge(
        state.announcements,
        action.payload,
      );
    },
    mergeClarification(state, action: { payload: ClarificationResponseDTO }) {
      state.clarifications = EntityUtil.merge(
        state.clarifications,
        action.payload,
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
      state.submissions = EntityUtil.mergeBatch(
        state.submissions,
        action.payload.submissions,
      );
    },
  },
});
