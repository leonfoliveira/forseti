import { MockSubmissionResponseDTO } from "@/test/mock/response/MockDTOs";
import { HasMore, PaginationUtil } from "@/util/PaginationUtil";

function submission(id: string, version = 1) {
  return { ...MockSubmissionResponseDTO(), id, version };
}

function items(count: number) {
  return Array.from({ length: count }, (_, i) =>
    submission(`id-${String(i).padStart(3, "0")}`),
  );
}

describe("PaginationUtil", () => {
  describe("hasMore", () => {
    it("is true only for full pages", () => {
      expect(PaginationUtil.hasMore(items(PaginationUtil.PAGE_SIZE))).toBe(
        true,
      );
      expect(PaginationUtil.hasMore(items(PaginationUtil.PAGE_SIZE - 1))).toBe(
        false,
      );
    });
  });

  describe("hasMoreOf", () => {
    it("computes each paginated list of a dashboard and ignores the rest", () => {
      expect(
        PaginationUtil.hasMoreOf({
          submissions: items(PaginationUtil.PAGE_SIZE),
          announcements: [],
          members: items(PaginationUtil.PAGE_SIZE),
        } as never),
      ).toEqual({ submissions: true, announcements: false });
    });
  });

  describe("oldestId", () => {
    it("returns the lowest id", () => {
      expect(
        PaginationUtil.oldestId([
          submission("b"),
          submission("a"),
          submission("c"),
        ]),
      ).toBe("a");
    });

    it("returns undefined for no items", () => {
      expect(PaginationUtil.oldestId([])).toBeUndefined();
      expect(PaginationUtil.oldestId(undefined)).toBeUndefined();
    });
  });

  describe("merge", () => {
    const loaded = [submission("b"), submission("c")];

    it("adds a newer item", () => {
      expect(PaginationUtil.merge(loaded, submission("d"), true)).toHaveLength(
        3,
      );
    });

    it("updates a known item even when older pages remain", () => {
      const updated = submission("b", 2);

      expect(PaginationUtil.merge(loaded, updated, true)).toContainEqual(
        updated,
      );
    });

    it("leaves out an unknown item older than the loaded ones while older pages remain", () => {
      expect(PaginationUtil.merge(loaded, submission("a"), true)).toEqual(
        loaded,
      );
    });

    it("adds an older item when every page is loaded", () => {
      expect(PaginationUtil.merge(loaded, submission("a"), false)).toHaveLength(
        3,
      );
      expect(
        PaginationUtil.merge(loaded, submission("a"), undefined),
      ).toHaveLength(3);
    });

    it("adds an item to an empty list", () => {
      const item = submission("a");

      expect(PaginationUtil.merge(undefined, item, true)).toEqual([item]);
    });
  });

  describe("mergeBatch", () => {
    it("keeps known and newer items while older pages remain", () => {
      const loaded = [submission("b"), submission("c")];

      const result = PaginationUtil.mergeBatch(
        loaded,
        [submission("a"), submission("b", 2), submission("d")],
        true,
      );

      expect(result.map((s) => [s.id, s.version])).toEqual([
        ["b", 2],
        ["c", 1],
        ["d", 1],
      ]);
    });
  });

  describe("appendPage", () => {
    it("appends the page without duplicates and records whether more remain", () => {
      const state: { submissions: ReturnType<typeof submission>[] } & {
        hasMore?: HasMore;
      } = { submissions: [submission("c"), submission("b")] };

      PaginationUtil.appendPage(state, {
        list: "submissions",
        items: [submission("b"), submission("a")],
      });

      expect(state.submissions.map((s) => s.id)).toEqual(["c", "b", "a"]);
      expect(state.hasMore).toEqual({ submissions: false });
    });
  });
});
