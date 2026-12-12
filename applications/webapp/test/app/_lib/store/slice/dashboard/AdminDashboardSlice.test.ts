import {
  AdminDashboardSlice,
  AdminDashboardState,
} from "@/app/_lib/store/slice/dashboard/AdminDashboardSlice";
import { MemberType } from "@/domain/enumerate/MemberType";
import { ContestWithMembersAndProblemsResponseDTO } from "@/port/dto/response/contest/ContestWithMembersAndProblemsResponseDTO";
import {
  MockAdminDashboardResponseDTO,
  MockAnnouncementResponseDTO,
  MockClarificationResponseDTO,
  MockContestResponseDTO,
  MockContestWithMembersAndProblemsDTO,
  MockLeaderboardCellResponseDTO,
  MockLeaderboardResponseDTO,
  MockMemberWithLoginResponseDTO,
  MockPrintRequestResponseDTO,
  MockSubmissionWithCodeAndExecutionsResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { PaginationUtil } from "@/util/PaginationUtil";

describe("AdminDashboardSlice", () => {
  const root = MockMemberWithLoginResponseDTO({ type: MemberType.ROOT });
  const baseState = MockAdminDashboardResponseDTO();
  const stateWithData: AdminDashboardState = {
    ...baseState,
    members: [root, ...baseState.members],
  };

  /**
   * Asserts the contest was split into the dashboard lists, keeping the global (ROOT) members.
   */
  function expectContestApplied(
    state: AdminDashboardState,
    contest: ContestWithMembersAndProblemsResponseDTO,
  ) {
    const { members, problems, ...rest } = contest;
    expect(state.contest).toEqual(rest);
    expect(state.members).toEqual([root, ...members]);
    expect(state.problems).toEqual(problems);
  }

  it("should set the initial state correctly", () => {
    const state = AdminDashboardSlice.reducer(
      undefined,
      AdminDashboardSlice.actions.set(stateWithData),
    );
    expect(state).toEqual({
      ...stateWithData,
      hasMore: PaginationUtil.hasMoreOf(stateWithData),
    });
  });

  it("should reset the state", () => {
    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.reset(),
    );

    expect(state).toEqual({});
  });

  it("should set the contest", () => {
    const newContest = MockContestWithMembersAndProblemsDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.setContest(newContest),
    );

    expectContestApplied(state, newContest);
  });

  it("should keep the members and problems when the contest does not carry them", () => {
    const contest = MockContestResponseDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.setContest(contest),
    );

    expect(state.contest).toEqual(contest);
    expect(state.members).toEqual(stateWithData.members);
    expect(state.problems).toEqual(stateWithData.problems);
  });

  it("should set the leaderboard", () => {
    const newLeaderboard = MockLeaderboardResponseDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.setLeaderboard(newLeaderboard),
    );

    expect(state.leaderboard).toEqual(newLeaderboard);
  });

  it("should merge a leaderboard cell", () => {
    const leaderboardCell = MockLeaderboardCellResponseDTO({
      memberId: stateWithData.leaderboard.rows[0].memberId,
      problemId: stateWithData.leaderboard.rows[0].cells[0].problemId,
      isAccepted: !stateWithData.leaderboard.rows[0].cells[0].isAccepted,
    });

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.mergeLeaderboard(leaderboardCell),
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

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.mergeFrozenLeaderboard(frozenLeaderboardCell),
    );

    expect(state.frozenLeaderboard.rows[0].cells[0].isAccepted).toBe(
      frozenLeaderboardCell.isAccepted,
    );
  });

  it("should merge a new submission", () => {
    const newSubmission = MockSubmissionWithCodeAndExecutionsResponseDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.mergeSubmission(newSubmission),
    );

    expect(state.submissions).toHaveLength(2);
    expect(state.submissions).toContainEqual(newSubmission);
  });

  it("should merge a batch of submissions", () => {
    const existing = stateWithData.submissions[0];
    const resubmitted = { ...existing, version: existing.version + 1 };
    const newSubmission = MockSubmissionWithCodeAndExecutionsResponseDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.mergeSubmissionBatch([
        resubmitted,
        newSubmission,
      ]),
    );

    expect(state.submissions).toHaveLength(2);
    expect(state.submissions).toContainEqual(resubmitted);
    expect(state.submissions).toContainEqual(newSubmission);
  });

  it("should merge a new announcement", () => {
    const newAnnouncement = MockAnnouncementResponseDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.mergeAnnouncement(newAnnouncement),
    );

    expect(state.announcements).toHaveLength(2);
    expect(state.announcements).toContainEqual(newAnnouncement);
  });

  it("should merge a new clarification", () => {
    const mockClarification = MockClarificationResponseDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.mergeClarification(mockClarification),
    );

    expect(state.clarifications).toHaveLength(2);
    expect(state.clarifications).toContainEqual(mockClarification);
  });

  it("should freeze the contest", () => {
    const mockContest = MockContestWithMembersAndProblemsDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.freeze(mockContest),
    );

    expectContestApplied(state, mockContest);
    expect(state.frozenLeaderboard).toEqual(stateWithData.leaderboard);
  });

  it("should unfreeze the contest", () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    const leaderboard = MockLeaderboardResponseDTO();
    const submissions = [MockSubmissionWithCodeAndExecutionsResponseDTO()];

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.unfreeze({
        contest,
        leaderboard,
        submissions,
      }),
    );

    expectContestApplied(state, contest);
    expect(state.leaderboard).toEqual(leaderboard);
    expect(state.frozenLeaderboard).toEqual(leaderboard);
    expect(state.submissions).toEqual(expect.arrayContaining(submissions));
  });

  it("appends an older page of submissions", () => {
    const item = MockSubmissionWithCodeAndExecutionsResponseDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.appendPage({
        list: "submissions",
        items: [item],
      }),
    );

    expect(state.submissions).toContainEqual(item);
    expect(state.hasMore?.submissions).toBe(false);
  });

  it("appends an older page of announcements", () => {
    const item = MockAnnouncementResponseDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.appendPage({
        list: "announcements",
        items: [item],
      }),
    );

    expect(state.announcements).toContainEqual(item);
    expect(state.hasMore?.announcements).toBe(false);
  });

  it("appends an older page of clarifications", () => {
    const item = MockClarificationResponseDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.appendPage({
        list: "clarifications",
        items: [item],
      }),
    );

    expect(state.clarifications).toContainEqual(item);
    expect(state.hasMore?.clarifications).toBe(false);
  });

  it("appends an older page of printRequests", () => {
    const item = MockPrintRequestResponseDTO();

    const state = AdminDashboardSlice.reducer(
      stateWithData,
      AdminDashboardSlice.actions.appendPage({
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
    const state = AdminDashboardSlice.reducer(
      {
        ...stateWithData,
        announcements: [loaded],
        hasMore: { announcements: true },
      },
      AdminDashboardSlice.actions.mergeAnnouncement(older),
    );

    expect(state.announcements).toEqual([loaded]);
  });
});
