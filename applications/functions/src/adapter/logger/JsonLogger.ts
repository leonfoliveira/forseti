import type { LogFields, Logger } from "@/port/output/logger/Logger";

/**
 * Writes one JSON object per line to stdout, so CloudWatch Logs Insights
 * discovers every field. Lines are written directly instead of through
 * `console`, which the Lambda runtime would wrap in its own envelope.
 */
export class JsonLogger implements Logger {
  private context: LogFields = {};

  constructor(
    private readonly write: (line: string) => void = (line) => {
      process.stdout.write(line);
    },
  ) {}

  setContext(fields: LogFields): void {
    this.context = { ...fields };
  }

  debug(message: string, fields?: LogFields): void {
    this.log("debug", message, fields);
  }

  info(message: string, fields?: LogFields): void {
    this.log("info", message, fields);
  }

  warn(message: string, fields?: LogFields): void {
    this.log("warn", message, fields);
  }

  error(message: string, fields?: LogFields): void {
    this.log("error", message, fields);
  }

  private log(level: string, message: string, fields: LogFields = {}): void {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...this.context,
      ...fields,
    };
    this.write(`${JSON.stringify(entry, serialize)}\n`);
  }
}

function serialize(_key: string, value: unknown): unknown {
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  return value;
}
