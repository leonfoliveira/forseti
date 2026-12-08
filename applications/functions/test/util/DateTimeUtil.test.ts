import { toUtcTimestamp } from "@/util/DateTimeUtil";

describe("toUtcTimestamp", () => {
  it("formats dates as UTC timestamps without zone", () => {
    expect(toUtcTimestamp(new Date("2026-12-08T01:02:03.456-03:00"))).toBe(
      "2026-12-08T04:02:03.456",
    );
  });
});
