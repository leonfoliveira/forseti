import {
  StaffDashboardSlice,
  StaffDashboardState,
} from "@/app/_lib/store/slice/dashboard/StaffDashboardSlice";
import {
  MockAnnouncementResponseDTO,
  MockClarificationResponseDTO,
  MockContestResponseDTO,
  MockLeaderboardCellResponseDTO,
  MockLeaderboardResponseDTO,
  MockPrintRequestResponseDTO,
  MockStaffDashboardResponseDTO,
  MockSubmissionWithCodeAndExecutionsResponseDTO,
  MockSubmissionWithCodeResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { PaginationUtil } from "@/util/PaginationUtil";

describe("StaffDashboardSlice", () => {
  const stateWithData: StaffDashboardState = MockStaffDashboardResponseDTO();

  it("should set the initial state correctly", () => {
    const state = StaffDashboardSlice.reducer(
      undefined,
      StaffDashboardSlice.actions.set(stateWithData),
    );
    expect(state).toEqual({
      ...stateWithData,
      hasMore: PaginationUtil.hasMoreOf(stateWithData),
    });
  });

  it("should reset the state", () => {
    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.reset(),
    );

    expect(state).toEqual({});
  });

  it("should set the leaderboard", () => {
    const newLeaderboard = MockLeaderboardResponseDTO();

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.setLeaderboard(newLeaderboard),
    );

    expect(state.leaderboard).toEqual(newLeaderboard);
  });

  it("should merge a leaderboard cell", () => {
    const leaderboardCell = MockLeaderboardCellResponseDTO({
      memberId: stateWithData.leaderboard.rows[0].memberId,
      problemId: stateWithData.leaderboard.rows[0].cells[0].problemId,
      isAccepted: !stateWithData.leaderboard.rows[0].cells[0].isAccepted,
    });

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.mergeLeaderboard(leaderboardCell),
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

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.mergeFrozenLeaderboard(frozenLeaderboardCell),
    );

    expect(state.frozenLeaderboard.rows[0].cells[0].isAccepted).toBe(
      frozenLeaderboardCell.isAccepted,
    );
  });

  it("should merge a new submission", () => {
    const newSubmission = MockSubmissionWithCodeAndExecutionsResponseDTO();

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.mergeSubmission(newSubmission),
    );

    expect(state.submissions).toHaveLength(2);
    expect(state.submissions).toContainEqual(newSubmission);
  });

  it("should merge a new announcement", () => {
    const newAnnouncement = MockAnnouncementResponseDTO();

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.mergeAnnouncement(newAnnouncement),
    );

    expect(state.announcements).toHaveLength(2);
    expect(state.announcements).toContainEqual(newAnnouncement);
  });

  it("should merge a new clarification", () => {
    const mockClarification = MockClarificationResponseDTO();

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.mergeClarification(mockClarification),
    );

    expect(state.clarifications).toHaveLength(2);
    expect(state.clarifications).toContainEqual(mockClarification);
  });

  it("should set the contest", () => {
    const contest = MockContestResponseDTO({
      pausedAt: "2026-01-01T01:00:00.000Z",
    });

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.setContest(contest),
    );

    expect(state.contest).toEqual(contest);
  });

  it("should freeze the contest", () => {
    const mockContest = MockContestResponseDTO();

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.freeze(mockContest),
    );

    expect(state.contest).toEqual(mockContest);
  });

  it("should unfreeze the contest", () => {
    const contest = MockContestResponseDTO();
    const leaderboard = MockLeaderboardResponseDTO();
    const submissions = [MockSubmissionWithCodeAndExecutionsResponseDTO()];

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.unfreeze({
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

  it("appends an older page of submissions", () => {
    const item = MockSubmissionWithCodeResponseDTO();

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.appendPage({
        list: "submissions",
        items: [item],
      }),
    );

    expect(state.submissions).toContainEqual(item);
    expect(state.hasMore?.submissions).toBe(false);
  });

  it("appends an older page of announcements", () => {
    const item = MockAnnouncementResponseDTO();

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.appendPage({
        list: "announcements",
        items: [item],
      }),
    );

    expect(state.announcements).toContainEqual(item);
    expect(state.hasMore?.announcements).toBe(false);
  });

  it("appends an older page of clarifications", () => {
    const item = MockClarificationResponseDTO();

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.appendPage({
        list: "clarifications",
        items: [item],
      }),
    );

    expect(state.clarifications).toContainEqual(item);
    expect(state.hasMore?.clarifications).toBe(false);
  });

  it("appends an older page of printRequests", () => {
    const item = MockPrintRequestResponseDTO();

    const state = StaffDashboardSlice.reducer(
      stateWithData,
      StaffDashboardSlice.actions.appendPage({
        list: "printRequests",
        items: [item],
      }),
    );

    expect(state.printRequests).toContainEqual(item);
    expect(state.hasMore?.printRequests).toBe(false);
  });

  it("leaves out a live announcement older than the loaded ones while older pages remain", () => {
    const loaded = {
      ...MockAnnouncementResponseDTO(),
      id: "019b0000-0000-7000-8000-000000000002",
    };
    const older = {
      ...MockAnnouncementResponseDTO(),
      id: "019b0000-0000-7000-8000-000000000001",
    };
    const state = StaffDashboardSlice.reducer(
      {
        ...stateWithData,
        announcements: [loaded],
        hasMore: { announcements: true },
      },
      StaffDashboardSlice.actions.mergeAnnouncement(older),
    );

    expect(state.announcements).toEqual([loaded]);
  });
});
