import { VersionSort } from "@/util/VersionSort";

describe("VersionSort", () => {
  // The same cases as the autojudge's test_version_sort.py, whose expected
  // orders were produced by `LC_ALL=C.UTF-8 sort -V` (GNU coreutils 9.7).
  const referenceOrders = [
    ["001", "01", "1", "2", "10", "a1", "a2", "a10", "b1"],
    ["1.5", "1.9", "1.10", "A", "B", "a", "b"],
    ["x~", "x~1", "x", "x.a", "x1", "x.1"],
    [".h", "2.tar", "2.tar.gz", "10.tar.gz"],
    ["0", "case-9", "case-10", "case_1", "casé"],
  ];

  it.each(referenceOrders)("sorts like sort -V: %s", (...expected) => {
    expect([...expected].reverse().sort(VersionSort.compare)).toEqual(expected);
    expect([...expected].sort().sort(VersionSort.compare)).toEqual(expected);
  });

  it.each([
    ["2", "10", -1],
    ["10", "2", 1],
    ["a", "a", 0],
    ["", "", 0],
    ["", "a", -1],
    ["a", "", 1],
    [".", "..", -1],
    ["..", ".", 1],
    [".", ".", 0],
    ["..", "..", 0],
    ["..", ".a", -1],
    [".a", "..", 1],
    [".a", "a", -1],
    ["a", ".a", 1],
    [".0", ".a9", -1],
    ["12", "21", -1],
    ["123", "129", -1],
    ["01", "1", -1],
    ["1", "01", 1],
  ])("compares %p and %p as %p", (a, b, expected) => {
    expect(VersionSort.compare(a, b)).toBe(expected);
  });

  it("compares only the sign", () => {
    expect(VersionSort.compare("z", "a")).toBe(1);
    expect(VersionSort.compare("a", "z")).toBe(-1);
  });
});
