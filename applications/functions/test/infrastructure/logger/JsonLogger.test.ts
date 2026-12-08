import { JsonLogger } from "@/infrastructure/logger/JsonLogger";
import { memoryLogger, silenceStdout } from "@/test/helpers";

describe("JsonLogger", () => {
  it("writes one JSON line per entry with level, message, context and fields", () => {
    const { logger, entries } = memoryLogger();

    logger.setContext({ function: "f", requestId: "r" });
    logger.info("hello", { count: 2 });

    expect(entries).toEqual([
      {
        timestamp: expect.any(String),
        level: "info",
        message: "hello",
        function: "f",
        requestId: "r",
        count: 2,
      },
    ]);
  });

  it("replaces the context", () => {
    const { logger, entries } = memoryLogger();

    logger.setContext({ requestId: "r1", extra: true });
    logger.setContext({ requestId: "r2" });
    logger.info("hello");

    expect(entries[0]).toEqual({
      timestamp: expect.any(String),
      level: "info",
      message: "hello",
      requestId: "r2",
    });
  });

  it("supports every level", () => {
    const { logger, entries } = memoryLogger();

    logger.debug("d");
    logger.info("i");
    logger.warn("w");
    logger.error("e");

    expect(entries.map((entry) => entry.level)).toEqual([
      "debug",
      "info",
      "warn",
      "error",
    ]);
  });

  it("serializes errors", () => {
    const { logger, entries } = memoryLogger();

    logger.error("failed", { error: new TypeError("boom") });

    expect(entries[0]?.error).toEqual({
      name: "TypeError",
      message: "boom",
      stack: expect.any(String),
    });
  });

  it("writes to stdout by default", () => {
    const write = silenceStdout();

    new JsonLogger().info("hello");

    expect(write).toHaveBeenCalledWith(
      expect.stringMatching(/^\{.*"message":"hello".*\}\n$/),
    );
  });
});
