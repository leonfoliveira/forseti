import {
  AuditorDashboardSlice,
  AuditorDashboardState,
} from "@/app/_lib/store/slice/dashboard/AuditorDashboardSlice";
import {
  MockContestResponseDTO,
  MockSubmissionWithCodeAndExecutionsResponseDTO,
} from "@/test/mock/response/MockDTOs";
import {
  MockAnnouncementResponseDTO,
  MockAuditorDashboardResponseDTO,
  MockClarificationResponseDTO,
  MockLeaderboardCellResponseDTO,
  MockLeaderboardResponseDTO,
  MockPrintRequestResponseDTO,
} from "@/test/mock/response/MockDTOs";

describe("AuditorDashboardSlice", () => {
  const stateWithData: AuditorDashboardState = {
    ...MockAuditorDashboardResponseDTO(),
  };

  it("should set the initial state correctly", () => {
    const state = AuditorDashboardSlice.reducer(
      undefined,
      AuditorDashboardSlice.actions.set(stateWithData),
    );
    expect(state).toEqual(stateWithData);
  });

  it("should reset the state", () => {
    const state = AuditorDashboardSlice.reducer(
      stateWithData,
      AuditorDashboardSlice.actions.reset(),
    );

    expect(state).toEqual({});
  });

  it("should set the leaderboard", () => {
    const newLeaderboard = MockLeaderboardResponseDTO();

    const state = AuditorDashboardSlice.reducer(
      stateWithData,
      AuditorDashboardSlice.actions.setLeaderboard(newLeaderboard),
    );

    expect(state.leaderboard).toEqual(newLeaderboard);
  });

  it("should merge a leaderboard cell", () => {
    const leaderboardCell = MockLeaderboardCellResponseDTO({
      memberId: stateWithData.leaderboard.rows[0].memberId,
      problemId: stateWithData.leaderboard.rows[0].cells[0].problemId,
      isAccepted: !stateWithData.leaderboard.rows[0].cells[0].isAccepted,
    });

    const state = AuditorDashboardSlice.reducer(
      stateWithData,
      AuditorDashboardSlice.actions.mergeLeaderboard(leaderboardCell),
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

    const state = AuditorDashboardSlice.reducer(
      stateWithData,
      AuditorDashboardSlice.actions.mergeFrozenLeaderboard(
        frozenLeaderboardCell,
      ),
    );

    expect(state.frozenLeaderboard.rows[0].cells[0].isAccepted).toBe(
      frozenLeaderboardCell.isAccepted,
    );
  });

  it("should merge a new submission", () => {
    const newSubmission = MockSubmissionWithCodeAndExecutionsResponseDTO();

    const state = AuditorDashboardSlice.reducer(
      stateWithData,
      AuditorDashboardSlice.actions.mergeSubmission(newSubmission),
    );

    expect(state.submissions).toHaveLength(2);
    expect(state.submissions).toContainEqual(newSubmission);
  });

  it("should merge a new announcement", () => {
    const newAnnouncement = MockAnnouncementResponseDTO();

    const state = AuditorDashboardSlice.reducer(
      stateWithData,
      AuditorDashboardSlice.actions.mergeAnnouncement(newAnnouncement),
    );

    expect(state.announcements).toHaveLength(2);
    expect(state.announcements).toContainEqual(newAnnouncement);
  });

  it("should merge a new clarification", () => {
    const mockClarification = MockClarificationResponseDTO();

    const state = AuditorDashboardSlice.reducer(
      stateWithData,
      AuditorDashboardSlice.actions.mergeClarification(mockClarification),
    );

    expect(state.clarifications).toHaveLength(2);
    expect(state.clarifications).toContainEqual(mockClarification);
  });

  it("should set the contest", () => {
    const contest = MockContestResponseDTO({
      pausedAt: "2026-01-01T01:00:00.000Z",
    });

    const state = AuditorDashboardSlice.reducer(
      stateWithData,
      AuditorDashboardSlice.actions.setContest(contest),
    );

    expect(state.contest).toEqual(contest);
  });

  it("should freeze the contest", () => {
    const mockContest = MockContestResponseDTO();

    const state = AuditorDashboardSlice.reducer(
      stateWithData,
      AuditorDashboardSlice.actions.freeze(mockContest),
    );

    expect(state.contest).toEqual(mockContest);
    expect(state.frozenLeaderboard).toEqual(stateWithData.leaderboard);
  });

  it("should unfreeze the contest", () => {
    const contest = MockContestResponseDTO();
    const leaderboard = MockLeaderboardResponseDTO();
    const submissions = [MockSubmissionWithCodeAndExecutionsResponseDTO()];

    const state = AuditorDashboardSlice.reducer(
      stateWithData,
      AuditorDashboardSlice.actions.unfreeze({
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

  it("should merge a print request", () => {
    const printRequest = MockPrintRequestResponseDTO();

    const state = AuditorDashboardSlice.reducer(
      stateWithData,
      AuditorDashboardSlice.actions.mergePrintRequest(printRequest),
    );

    expect(state.printRequests).toContainEqual(printRequest);
  });
});
