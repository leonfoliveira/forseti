export interface Logger {
  /**
   * Logs a debug message.
   * @param message The message to log.
   */
  debug(message: string): void;

  /**
   * Logs an info message.
   * @param message The message to log.
   */
  info(message: string): void;

  /**
   * Logs a warning message.
   * @param message The message to log.
   */
  warn(message: string): void;

  /**
   * Logs an error message.
   * @param message The message to log.
   * @param error Optional error object to log.
   */
  error(message: string, error?: unknown): void;
}
