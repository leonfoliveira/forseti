/**
 * Formats a date as a UTC timestamp without zone. Core stores timestamps as
 * UTC in `timestamp` (without time zone) columns (hibernate.jdbc.time_zone:
 * UTC), so values written and compared this way do not depend on the session
 * time zone.
 */
export function toUtcTimestamp(date: Date): string {
  return date.toISOString().slice(0, -1);
}
