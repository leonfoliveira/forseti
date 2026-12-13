import { ServerClock } from "@/util/ServerClock";

describe("ServerClock", () => {
  beforeEach(() => {
    jest.setSystemTime(new Date("2026-05-15T12:00:00.000Z"));
    ServerClock.reset();
  });

  afterAll(() => ServerClock.reset());

  it("uses the local clock before any response", () => {
    expect(ServerClock.now()).toBe(Date.now());
  });

  it("follows the server clock from the midpoint of the request", () => {
    const local = Date.now();
    // The server is a minute ahead; the request took 200 ms
    ServerClock.sync(local - 100 + 60_000, local - 200, local);

    expect(ServerClock.now()).toBe(local + 60_000);
    expect(ServerClock.date().toISOString()).toBe("2026-05-15T12:01:00.000Z");
  });

  it("ignores an invalid server time", () => {
    ServerClock.sync(Number("abc"), Date.now(), Date.now());

    expect(ServerClock.now()).toBe(Date.now());
  });
});
