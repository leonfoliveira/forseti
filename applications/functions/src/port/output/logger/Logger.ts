export type LogFields = Record<string, unknown>;

export interface Logger {
  /**
   * Replaces the fields added to every following entry, such as the function
   * name and request ID of the current invocation.
   */
  setContext(fields: LogFields): void;
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
}
