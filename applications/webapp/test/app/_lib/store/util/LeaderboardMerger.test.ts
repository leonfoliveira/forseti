import { LeaderboardMerger } from "@/app/_lib/store/util/LeaderboardMerger";
import { MockDate } from "@/test/mock/MockDate";
import {
  MockLeaderboardCellResponseDTO,
  MockLeaderboardResponseDTO,
} from "@/test/mock/response/MockDTOs";

describe("LeaderboardMerger", () => {
  it("should ignore update for row not found in the leaderboard", () => {
    const leaderboard = MockLeaderboardResponseDTO();
    const result = LeaderboardMerger.merge(
      leaderboard,
      MockLeaderboardCellResponseDTO(),
    );
    expect(result).toBe(leaderboard);
  });

  it("should ignore update for cell not found in the leaderboard row", () => {
    const leaderboard = MockLeaderboardResponseDTO();
    const row = leaderboard.rows[0];
    const result = LeaderboardMerger.merge(leaderboard, {
      ...MockLeaderboardCellResponseDTO(),
      memberId: row.memberId,
    });
    expect(result).toBe(leaderboard);
  });

  it("should update an existing cell and sort the leaderboard", () => {
    const leaderboard = MockLeaderboardResponseDTO();
    const problemId = leaderboard.rows[0].cells[0].problemId;
    const now = MockDate.now();

    const row = {
      ...MockLeaderboardResponseDTO().rows[0],
      score: 0,
      penalty: 0,
    };

    const cell = {
      ...MockLeaderboardResponseDTO().rows[0].cells[0],
      problemId,
      isAccepted: false,
      penalty: 0,
    };

    row.cells[0] = cell;
    leaderboard.rows[0] = row;

    const result = LeaderboardMerger.merge(
      leaderboard,
      MockLeaderboardCellResponseDTO({
        problemId,
        memberId: row.memberId,
        isAccepted: true,
        acceptedAt: now.past(2).toISOString(),
        penalty: 1,
      }),
    );

    expect(result.rows[0].score).toBe(1);
    expect(result.rows[0].penalty).toBe(1);
    expect(result.rows[0].cells[0].isAccepted).toBe(true);
    expect(result.rows[0].cells[0].penalty).toBe(1);
  });
});
