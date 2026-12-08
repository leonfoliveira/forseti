import { mapSettled } from "@/util/ConcurrencyUtil";

describe("mapSettled", () => {
  it("settles every item in order, keeping failures", async () => {
    const results = await mapSettled([1, 2, 3], 2, async (n) => {
      if (n === 2) throw new Error("two");
      return n * 10;
    });

    expect(results).toEqual([
      { status: "fulfilled", value: 10 },
      { status: "rejected", reason: new Error("two") },
      { status: "fulfilled", value: 30 },
    ]);
  });

  it("never runs more than the limit at once", async () => {
    let running = 0;
    let peak = 0;

    await mapSettled(
      Array.from({ length: 10 }, (_, i) => i),
      3,
      async () => {
        running++;
        peak = Math.max(peak, running);
        await new Promise((resolve) => setTimeout(resolve, 1));
        running--;
      },
    );

    expect(peak).toBe(3);
  });

  it("returns nothing for no items", async () => {
    expect(await mapSettled([], 5, async () => 1)).toEqual([]);
  });

  it.each([0, -1, 1.5])("rejects a limit of %d", async (limit) => {
    await expect(mapSettled([1], limit, async () => 1)).rejects.toThrow(
      "positive integer",
    );
  });
});
