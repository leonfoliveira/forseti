import { ConsoleLogger } from "@/infrastructure/console/ConsoleLogger";

const methods = ["debug", "info", "warn", "error"] as const;
type Method = (typeof methods)[number];

describe("ConsoleLogger", () => {
  const spies = {} as Record<Method, jest.SpyInstance>;

  beforeEach(() => {
    for (const method of methods) {
      spies[method] = jest
        .spyOn(console, method)
        .mockImplementation(() => {});
    }
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    ["debug", ["debug", "info", "warn", "error"]],
    ["info", ["info", "warn", "error"]],
    ["warn", ["warn", "error"]],
    ["error", ["error"]],
  ] as [string, Method[]][])(
    "should only log enabled methods when log level is %s",
    (logLevel, enabled) => {
      const logger = new ConsoleLogger(logLevel);

      for (const method of methods) {
        logger[method]("message");

        if (enabled.includes(method)) {
          expect(spies[method]).toHaveBeenCalledWith("message");
        } else {
          expect(spies[method]).not.toHaveBeenCalled();
        }
      }
    },
  );

  it("should log the exception along with the error message", () => {
    const exception = new Error("boom");

    new ConsoleLogger("error").error("message", exception);

    expect(spies.error).toHaveBeenCalledWith("message", exception);
  });

  it("should throw when log level is invalid", () => {
    expect(() => new ConsoleLogger("verbose")).toThrow(
      'Invalid log level "verbose". Expected one of: debug, info, warn, error',
    );
  });
});
