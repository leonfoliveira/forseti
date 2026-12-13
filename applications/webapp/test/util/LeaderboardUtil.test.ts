import { mock } from "jest-mock-extended";

import { MemberType } from "@/domain/enumerate/MemberType";
import { Logger } from "@/port/output/logger/Logger";
import { MockDate } from "@/test/mock/MockDate";
import {
  MockLeaderboardCellResponseDTO,
  MockLeaderboardResponseDTO,
  MockMemberResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { LeaderboardUtil } from "@/util/LeaderboardUtil";

const contestStartAt = "2026-01-01T00:00:00.000Z";

/**
 * Builds the dashboard members for test rows that carry the member name and type next to the row data.
 */
const membersOf = (
  rows: { memberId: string; memberName: string; memberType?: MemberType }[],
) =>
  rows.map((row) =>
    MockMemberResponseDTO({
      id: row.memberId,
      name: row.memberName,
      type: row.memberType ?? MemberType.CONTESTANT,
    }),
  );

describe("LeaderboardUtil", () => {
  const logger = mock<Logger>();
  const context = { contestStartAt, members: [] };

  describe("merge", () => {
    it("should ignore update for row not found in the leaderboard", () => {
      const leaderboard = MockLeaderboardResponseDTO();
      const result = LeaderboardUtil.merge(
        leaderboard,
        MockLeaderboardCellResponseDTO(),
        context,
        logger,
      );
      expect(result).toBe(leaderboard);
      expect(logger.warn).toHaveBeenCalled();
    });

    it("should ignore update for cell not found in the leaderboard row", () => {
      const leaderboard = MockLeaderboardResponseDTO();
      const row = leaderboard.rows[0];
      const result = LeaderboardUtil.merge(
        leaderboard,
        {
          ...MockLeaderboardCellResponseDTO(),
          memberId: row.memberId,
        },
        context,
        logger,
      );
      expect(result).toBe(leaderboard);
      expect(logger.warn).toHaveBeenCalled();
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
        context,
        logger,
      );

      expect(result.rows[0].score).toBe(1);
      expect(result.rows[0].penalty).toBe(1);
      expect(result.rows[0].cells[0].isAccepted).toBe(true);
      expect(result.rows[0].cells[0].penalty).toBe(1);
    });

    it("should update the pending and wrong submission counts of the cell", () => {
      const leaderboard = MockLeaderboardResponseDTO();
      const row = leaderboard.rows[0];
      const cell = row.cells[0];
      cell.judgingSubmissions = 0;
      cell.wrongSubmissions = 0;

      const result = LeaderboardUtil.merge(
        leaderboard,
        MockLeaderboardCellResponseDTO({
          problemId: cell.problemId,
          memberId: row.memberId,
          isAccepted: false,
          acceptedAt: undefined,
          wrongSubmissions: 2,
          judgingSubmissions: 1,
          penalty: 0,
        }),
        context,
        logger,
      );

      const merged = result.rows
        .find((it) => it.memberId === row.memberId)!
        .cells.find((it) => it.problemId === cell.problemId)!;
      expect(merged.judgingSubmissions).toBe(1);
      expect(merged.wrongSubmissions).toBe(2);
    });

    it("should only count accepted cells in the row score and penalty", () => {
      const leaderboard = MockLeaderboardResponseDTO();
      const row = leaderboard.rows[0];
      const updated = row.cells[0];
      row.cells.push(
        MockLeaderboardCellResponseDTO({
          memberId: row.memberId,
          isAccepted: false,
          acceptedAt: undefined,
          penalty: 0,
        }),
      );

      const result = LeaderboardUtil.merge(
        leaderboard,
        MockLeaderboardCellResponseDTO({
          problemId: updated.problemId,
          memberId: row.memberId,
          isAccepted: true,
          acceptedAt: MockDate.now().past(2).toISOString(),
          penalty: 20,
        }),
        context,
        logger,
      );

      const merged = result.rows.find((it) => it.memberId === row.memberId)!;
      expect(merged.score).toBe(1);
      expect(merged.penalty).toBe(20);
    });

    it("should update the ranks of the rows", () => {
      const leaderboard = MockLeaderboardResponseDTO();
      const base = leaderboard.rows[0];
      const buildMergeRow = (memberName: string) => ({
        ...base,
        memberId: crypto.randomUUID(),
        memberName,
        overallRank: 0,
        rank: 0,
        cells: [{ ...base.cells[0], problemId: crypto.randomUUID() }],
      });
      const rowA = buildMergeRow("A");
      const rowB = buildMergeRow("B");
      leaderboard.rows = [rowA, rowB];
      const rankContext = { contestStartAt, members: membersOf([rowA, rowB]) };

      const result = LeaderboardUtil.merge(
        leaderboard,
        MockLeaderboardCellResponseDTO({
          memberId: rowB.memberId,
          problemId: rowB.cells[0].problemId,
          isAccepted: true,
          acceptedAt: "2026-01-01T00:10:00.000Z",
          penalty: 10,
        }),
        rankContext,
        logger,
      );

      const names = new Map<string, string>([
        [rowA.memberId, "A"],
        [rowB.memberId, "B"],
      ]);
      expect(
        result.rows.map((it) => [names.get(it.memberId), it.overallRank]),
      ).toEqual([
        ["B", 1],
        ["A", 2],
      ]);
      expect(result.rows.map((it) => it.rank)).toEqual([1, 2]);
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
          new Date(contestStartAt).getTime() + offsetMs,
        ).toISOString();
        return LeaderboardUtil.merge(
          leaderboard,
          MockLeaderboardCellResponseDTO({
            memberId: row.memberId,
            problemId: row.cells[cellIndex].problemId,
            isAccepted: true,
            acceptedAt,
          }),
          context,
          logger,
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
          context,
          logger,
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
      memberType = MemberType.CONTESTANT,
    ) => ({
      ...MockLeaderboardResponseDTO().rows[0],
      ...(memberId ? { memberId } : {}),
      memberType,
      memberName,
      score,
      penalty,
      latestAcceptedMinute,
    });

    // The rows keep their extra name and type fields through sorting, so they can be read back
    const sortRows = (rows: ReturnType<typeof buildRow>[]) =>
      LeaderboardUtil.toSorted(
        MockLeaderboardResponseDTO({ rows }),
        membersOf(rows),
      ).rows as ReturnType<typeof buildRow>[];

    const sortedNames = (rows: ReturnType<typeof buildRow>[]) =>
      sortRows(rows).map((it) => it.memberName);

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
      const result = sortRows([
        buildRow("A", 1, 1, 30, "00000000-0000-0000-0000-000000000002"),
        buildRow("A", 1, 1, 30, "00000000-0000-0000-0000-000000000001"),
      ]);

      expect(result.map((it) => it.memberId)).toEqual([
        "00000000-0000-0000-0000-000000000001",
        "00000000-0000-0000-0000-000000000002",
      ]);
    });

    // Every input order must give the same result, which an inconsistent comparator cannot
    it.each([
      ["A", "B", "C"],
      ["C", "B", "A"],
      ["B", "C", "A"],
      ["A", "C", "B"],
    ])(
      "should order tied rows by name, then id, regardless of input order (%s, %s, %s)",
      (...names) => {
        const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;
        const rowsByName: Record<string, ReturnType<typeof buildRow>[]> = {
          A: [buildRow("A", 1, 1, 30, id(1))],
          B: [buildRow("B", 1, 1, 30, id(3)), buildRow("B", 1, 1, 30, id(2))],
          C: [buildRow("C", 1, 1, 30, id(4))],
        };
        const rows = names.flatMap((name) => rowsByName[name]);

        for (const input of [rows, [...rows].reverse()]) {
          const result = sortRows(input);
          expect(result.map((it) => it.memberId)).toEqual([
            id(1),
            id(2),
            id(3),
            id(4),
          ]);
        }
      },
    );

    describe("ranks", () => {
      const ranksOf = (rows: ReturnType<typeof buildRow>[]) =>
        sortRows(rows).map((it) => [it.memberName, it.overallRank, it.rank]);

      it("should rank rows sequentially when there are no ties", () => {
        expect(
          ranksOf([
            buildRow("C", 0, 0),
            buildRow("A", 2, 10, 20),
            buildRow("B", 1, 5, 10),
          ]),
        ).toEqual([
          ["A", 1, 1],
          ["B", 2, 2],
          ["C", 3, 3],
        ]);
      });

      it("should give the same rank to rows that only differ by member name and id", () => {
        expect(
          ranksOf([
            buildRow("D", 0, 0),
            buildRow("C", 1, 5, 10),
            buildRow("B", 1, 5, 10),
            buildRow("A", 2, 10, 20),
            buildRow("E", 0, 0),
          ]),
        ).toEqual([
          ["A", 1, 1],
          ["B", 2, 2],
          ["C", 2, 2],
          ["D", 4, 4],
          ["E", 4, 4],
        ]);
      });

      it("should not tie rows with different latest accepted minute", () => {
        expect(
          ranksOf([buildRow("A", 1, 5, 10), buildRow("B", 1, 5, 11)]),
        ).toEqual([
          ["A", 1, 1],
          ["B", 2, 2],
        ]);
      });

      it("should compute contestant rank only among official contestants", () => {
        const unofficial = MemberType.UNOFFICIAL_CONTESTANT;

        expect(
          ranksOf([
            buildRow("C", 1, 0, 10),
            buildRow("U2", 2, 0, 10, undefined, unofficial),
            buildRow("B", 2, 0, 10),
            buildRow("U1", 3, 0, 10, undefined, unofficial),
            buildRow("A", 2, 0, 10),
          ]),
        ).toEqual([
          ["U1", 1, undefined],
          ["A", 2, 1],
          ["B", 2, 1],
          ["U2", 2, undefined],
          ["C", 5, 3],
        ]);
      });

      it("should return no rows for an empty leaderboard", () => {
        expect(ranksOf([])).toEqual([]);
      });
    });
  });
});
