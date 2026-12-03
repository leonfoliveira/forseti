import { Logger } from "@/port/output/logger/Logger";

const LEVELS = ["debug", "info", "warn", "error"] as const;
type Level = (typeof LEVELS)[number];

export class ConsoleLogger implements Logger {
  private readonly minLevel: number;

  /**
   * @param logLevel Minimum level to print.
   * @throws Error if the level is not one of debug, info, warn or error.
   */
  constructor(logLevel: string) {
    const index = LEVELS.indexOf(logLevel as Level);
    if (index === -1) {
      throw new Error(
        `Invalid log level "${logLevel}". Expected one of: ${LEVELS.join(", ")}`,
      );
    }
    this.minLevel = index;
  }

  debug(message: string): void {
    if (this.isEnabled("debug")) {
      console.debug(message);
    }
  }

  info(message: string): void {
    if (this.isEnabled("info")) {
      console.info(message);
    }
  }

  warn(message: string): void {
    if (this.isEnabled("warn")) {
      console.warn(message);
    }
  }

  error(message: string, error?: unknown): void {
    if (error === undefined) {
      console.error(message);
    } else {
      console.error(message, error);
    }
  }

  private isEnabled(level: Level): boolean {
    return LEVELS.indexOf(level) >= this.minLevel;
  }
}
