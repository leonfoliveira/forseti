/**
 * The server's clock, estimated from the `X-Server-Time` header core adds to every response.
 *
 * Contest statuses, countdowns and the waiting page follow the server clock, so a machine whose clock is wrong does
 * not enter a contest early or late. Until a response arrives, the local clock is used.
 */
export class ServerClock {
  static readonly HEADER = "x-server-time";

  private static offsetMs = 0;

  /**
   * Updates the offset between the server and the local clock from a response.
   *
   * @param serverTimeMs The server time the response carried, in milliseconds since epoch.
   * @param requestStartMs The local time when the request was sent.
   * @param responseEndMs The local time when the response arrived.
   */
  static sync(
    serverTimeMs: number,
    requestStartMs: number,
    responseEndMs: number,
  ) {
    if (!Number.isFinite(serverTimeMs)) return;
    // The server read its clock somewhere between sending and receiving; the midpoint halves the error
    ServerClock.offsetMs = serverTimeMs - (requestStartMs + responseEndMs) / 2;
  }

  /**
   * @returns The server time in milliseconds since epoch.
   */
  static now(): number {
    return Date.now() + ServerClock.offsetMs;
  }

  /**
   * @returns The server time as a Date.
   */
  static date(): Date {
    return new Date(ServerClock.now());
  }

  /**
   * Forgets the offset, going back to the local clock.
   */
  static reset() {
    ServerClock.offsetMs = 0;
  }
}
