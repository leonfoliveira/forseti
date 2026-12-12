import {
  JudgeDashboardSlice,
  JudgeDashboardState,
} from "@/app/_lib/store/slice/dashboard/JudgeDashboardSlice";
import { MockSubmissionWithCodeAndExecutionsResponseDTO } from "@/test/mock/response/MockDTOs";
import {
  MockAnnouncementResponseDTO,
  MockClarificationResponseDTO,
  MockContestWithMembersAndProblemsDTO,
  MockJudgeDashboardResponseDTO,
  MockLeaderboardCellResponseDTO,
  MockLeaderboardResponseDTO,
} from "@/test/mock/response/MockDTOs";

describe("JudgeDashboardSlice", () => {
  const stateWithData: JudgeDashboardState = {
    ...MockJudgeDashboardResponseDTO(),
  };

  it("should set the initial state correctly", () => {
    const state = JudgeDashboardSlice.reducer(
      undefined,
      JudgeDashboardSlice.actions.set(stateWithData),
    );
    expect(state).toEqual(stateWithData);
  });

  it("should reset the state", () => {
    const state = JudgeDashboardSlice.reducer(
      stateWithData,
      JudgeDashboardSlice.actions.reset(),
    );

    expect(state).toEqual({});
  });

  it("should set the leaderboard", () => {
    const newLeaderboard = MockLeaderboardResponseDTO();

    const state = JudgeDashboardSlice.reducer(
      stateWithData,
      JudgeDashboardSlice.actions.setLeaderboard(newLeaderboard),
    );

    expect(state.leaderboard).toEqual(newLeaderboard);
  });

  it("should merge a leaderboard cell", () => {
    const leaderboardCell = MockLeaderboardCellResponseDTO({
      memberId: stateWithData.leaderboard.rows[0].memberId,
      problemId: stateWithData.leaderboard.rows[0].cells[0].problemId,
      isAccepted: !stateWithData.leaderboard.rows[0].cells[0].isAccepted,
    });

    const state = JudgeDashboardSlice.reducer(
      stateWithData,
      JudgeDashboardSlice.actions.mergeLeaderboard(leaderboardCell),
    );

    expect(state.leaderboard.rows[0].cells[0].isAccepted).toBe(
      leaderboardCell.isAccepted,
    );
  });

  it("should merge a frozen leaderboard cell", () => {
    const frozenLeaderboardCell = MockLeaderboardCellResponseDTO({
      memberId: stateWithData.frozenLeaderboard.rows[0].memberId,
      problemId: stateWithData.frozenLeaderboard.rows[0].cells[0].problemId,
      isAccepted: !stateWithData.frozenLeaderboard.rows[0].cells[0].isAccepted,
    });

    const state = JudgeDashboardSlice.reducer(
      stateWithData,
      JudgeDashboardSlice.actions.mergeFrozenLeaderboard(frozenLeaderboardCell),
    );

    expect(state.frozenLeaderboard.rows[0].cells[0].isAccepted).toBe(
      frozenLeaderboardCell.isAccepted,
    );
  });

  it("should merge a new submission", () => {
    const newSubmission = MockSubmissionWithCodeAndExecutionsResponseDTO();

    const state = JudgeDashboardSlice.reducer(
      stateWithData,
      JudgeDashboardSlice.actions.mergeSubmission(newSubmission),
    );

    expect(state.submissions).toHaveLength(2);
    expect(state.submissions).toContainEqual(newSubmission);
  });

  it("should merge a new announcement", () => {
    const newAnnouncement = MockAnnouncementResponseDTO();

    const state = JudgeDashboardSlice.reducer(
      stateWithData,
      JudgeDashboardSlice.actions.mergeAnnouncement(newAnnouncement),
    );

    expect(state.announcements).toHaveLength(2);
    expect(state.announcements).toContainEqual(newAnnouncement);
  });

  it("should merge a new clarification", () => {
    const mockClarification = MockClarificationResponseDTO();

    const state = JudgeDashboardSlice.reducer(
      stateWithData,
      JudgeDashboardSlice.actions.mergeClarification(mockClarification),
    );

    expect(state.clarifications).toHaveLength(2);
    expect(state.clarifications).toContainEqual(mockClarification);
  });

  it("should set the contest", () => {
    const contest = MockContestWithMembersAndProblemsDTO({
      pausedAt: "2026-01-01T01:00:00.000Z",
    });

    const state = JudgeDashboardSlice.reducer(
      stateWithData,
      JudgeDashboardSlice.actions.setContest(contest),
    );

    expect(state.contest).toEqual(contest);
  });

  it("should freeze the contest", () => {
    const mockContest = MockContestWithMembersAndProblemsDTO();

    const state = JudgeDashboardSlice.reducer(
      stateWithData,
      JudgeDashboardSlice.actions.freeze(mockContest),
    );

    expect(state.contest).toEqual(mockContest);
    expect(state.frozenLeaderboard).toEqual(stateWithData.leaderboard);
  });

  it("should unfreeze the contest", () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    const leaderboard = MockLeaderboardResponseDTO();
    const submissions = [MockSubmissionWithCodeAndExecutionsResponseDTO()];

    const state = JudgeDashboardSlice.reducer(
      stateWithData,
      JudgeDashboardSlice.actions.unfreeze({
        contest,
        leaderboard,
        submissions,
      }),
    );

    expect(state.contest).toEqual(contest);
    expect(state.leaderboard).toEqual(leaderboard);
    expect(state.frozenLeaderboard).toEqual(leaderboard);
    expect(state.submissions).toEqual(expect.arrayContaining(submissions));
  });
});
