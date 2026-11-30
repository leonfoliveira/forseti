import { MockDate } from "@/test/mock/MockDate";
import {
  MockLeaderboardCellResponseDTO,
  MockLeaderboardResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { LeaderboardUtil } from "@/util/LeaderboardUtil";

describe("LeaderboardUtil", () => {
  describe("merge", () => {
    it("should ignore update for row not found in the leaderboard", () => {
      const leaderboard = MockLeaderboardResponseDTO();
      const result = LeaderboardUtil.merge(
        leaderboard,
        MockLeaderboardCellResponseDTO(),
      );
      expect(result).toBe(leaderboard);
    });

    it("should ignore update for cell not found in the leaderboard row", () => {
      const leaderboard = MockLeaderboardResponseDTO();
      const row = leaderboard.rows[0];
      const result = LeaderboardUtil.merge(leaderboard, {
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

      const result = LeaderboardUtil.merge(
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

    describe("latestAcceptedMinute", () => {
      const buildLeaderboard = () => {
        const leaderboard = MockLeaderboardResponseDTO();
        const base = leaderboard.rows[0];
        const cells = ["a", "b"].map(() => ({
          ...base.cells[0],
          memberId: base.memberId,
          problemId: crypto.randomUUID(),
          isAccepted: false,
          acceptedAt: undefined,
          penalty: 0,
        }));
        leaderboard.rows = [{ ...base, cells }];
        return leaderboard;
      };

      const mergeAt = (
        leaderboard: ReturnType<typeof buildLeaderboard>,
        cellIndex: number,
        offsetMs: number,
      ) => {
        const row = leaderboard.rows[0];
        const acceptedAt = new Date(
          new Date(leaderboard.contestStartAt).getTime() + offsetMs,
        ).toISOString();
        return LeaderboardUtil.merge(
          leaderboard,
          MockLeaderboardCellResponseDTO({
            memberId: row.memberId,
            problemId: row.cells[cellIndex].problemId,
            isAccepted: true,
            acceptedAt,
          }),
        ).rows[0];
      };

      it("should set the minute of the first accepted cell", () => {
        const row = mergeAt(buildLeaderboard(), 0, 30 * 60_000);

        expect(row.latestAcceptedMinute).toBe(30);
      });

      it("should keep the latest minute among accepted cells", () => {
        const leaderboard = buildLeaderboard();
        mergeAt(leaderboard, 0, 50 * 60_000);

        const row = mergeAt(leaderboard, 1, 10 * 60_000);

        expect(row.latestAcceptedMinute).toBe(50);
      });

      it("should truncate to whole minutes", () => {
        const row = mergeAt(buildLeaderboard(), 0, 60_000 + 59_000);

        expect(row.latestAcceptedMinute).toBe(1);
      });

      it("should clear the minute when no cell is accepted anymore", () => {
        const leaderboard = buildLeaderboard();
        const row = mergeAt(leaderboard, 0, 30 * 60_000);

        const result = LeaderboardUtil.merge(
          leaderboard,
          MockLeaderboardCellResponseDTO({
            memberId: row.memberId,
            problemId: row.cells[0].problemId,
            isAccepted: false,
            acceptedAt: undefined,
          }),
        );

        expect(result.rows[0].latestAcceptedMinute).toBeUndefined();
      });
    });
  });

  describe("toSorted", () => {
    const buildRow = (
      memberName: string,
      score: number,
      penalty: number,
      latestAcceptedMinute?: number,
      memberId?: string,
    ) => ({
      ...MockLeaderboardResponseDTO().rows[0],
      ...(memberId ? { memberId } : {}),
      memberName,
      score,
      penalty,
      latestAcceptedMinute,
    });

    const sortedNames = (rows: ReturnType<typeof buildRow>[]) =>
      LeaderboardUtil.toSorted(MockLeaderboardResponseDTO({ rows })).rows.map(
        (it) => it.memberName,
      );

    it("should sort by score (descending)", () => {
      expect(
        sortedNames([
          buildRow("A", 0, 0),
          buildRow("B", 2, 10, 20),
          buildRow("C", 1, 10, 10),
        ]),
      ).toEqual(["B", "C", "A"]);
    });

    it("should sort by penalty (ascending) when scores are equal", () => {
      expect(
        sortedNames([buildRow("A", 1, 10, 10), buildRow("B", 1, 1, 20)]),
      ).toEqual(["B", "A"]);
    });

    it("should sort by latest accepted minute (ascending) when score and penalty are equal", () => {
      expect(
        sortedNames([buildRow("A", 1, 1, 60), buildRow("B", 1, 1, 30)]),
      ).toEqual(["B", "A"]);
    });

    it("should place rows without latest accepted minute first when otherwise tied", () => {
      expect(
        sortedNames([buildRow("A", 0, 0, 10), buildRow("B", 0, 0)]),
      ).toEqual(["B", "A"]);
    });

    it("should sort by member name (ascending) when latest accepted minutes are equal", () => {
      expect(
        sortedNames([buildRow("B", 1, 1, 30), buildRow("A", 1, 1, 30)]),
      ).toEqual(["A", "B"]);
    });

    it("should sort by member id (ascending) when member names are equal", () => {
      const result = LeaderboardUtil.toSorted(
        MockLeaderboardResponseDTO({
          rows: [
            buildRow("A", 1, 1, 30, "00000000-0000-0000-0000-000000000002"),
            buildRow("A", 1, 1, 30, "00000000-0000-0000-0000-000000000001"),
          ],
        }),
      );

      expect(result.rows.map((it) => it.memberId)).toEqual([
        "00000000-0000-0000-0000-000000000001",
        "00000000-0000-0000-0000-000000000002",
      ]);
    });
  });
});
