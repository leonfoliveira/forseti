import { env } from "@/config/env";
import { Logger } from "@/util/Logger";

const methods = ["debug", "info", "warn", "error"] as const;
type Method = (typeof methods)[number];

describe("Logger", () => {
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
    ["none", []],
  ] as [string, Method[]][])(
    "should only log enabled methods when log level is %s",
    (logLevel, enabled) => {
      (env as { logLevel: string }).logLevel = logLevel;

      for (const method of methods) {
        Logger[method]("message", { key: "value" });

        if (enabled.includes(method)) {
          expect(spies[method]).toHaveBeenCalledWith("message", {
            key: "value",
          });
        } else {
          expect(spies[method]).not.toHaveBeenCalled();
        }
      }
    },
  );
});
