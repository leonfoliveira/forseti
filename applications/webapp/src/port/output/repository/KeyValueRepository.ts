/**
 * Persists small client-side values, such as user preferences.
 *
 * Implementations must not throw: storage failures are treated as a missing
 * value on reads and ignored on writes.
 */
export interface KeyValueRepository {
  /**
   * @param key The key to read
   * @returns The stored value, or undefined if missing or unreadable
   */
  get<TValue>(key: string): TValue | undefined;

  /**
   * @param key The key to write
   * @param value A JSON-serializable value
   */
  set<TValue>(key: string, value: TValue): void;

  /**
   * @param key The key to remove
   */
  delete(key: string): void;
}
