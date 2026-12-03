import { env } from "@/config/env";

export class Logger {
  static debug(message: string, ...args: unknown[]) {
    if (["debug"].includes(env.logLevel)) {
      console.debug(message, ...args);
    }
  }

  static info(message: string, ...args: unknown[]) {
    if (["debug", "info"].includes(env.logLevel)) {
      console.info(message, ...args);
    }
  }

  static warn(message: string, ...args: unknown[]) {
    if (["debug", "info", "warn"].includes(env.logLevel)) {
      console.warn(message, ...args);
    }
  }

  static error(message: string, ...args: unknown[]) {
    if (["debug", "info", "warn", "error"].includes(env.logLevel)) {
      console.error(message, ...args);
    }
  }
}
