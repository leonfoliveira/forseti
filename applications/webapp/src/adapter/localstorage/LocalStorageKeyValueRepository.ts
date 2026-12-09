import { Logger } from "@/port/output/logger/Logger";
import { KeyValueRepository } from "@/port/output/repository/KeyValueRepository";

export class LocalStorageKeyValueRepository implements KeyValueRepository {
  constructor(private readonly logger: Logger) {}

  get<TValue>(key: string): TValue | undefined {
    try {
      const item = localStorage.getItem(key);
      return item === null ? undefined : (JSON.parse(item) as TValue);
    } catch (error) {
      this.logger.warn(`Failed to read "${key}" from local storage: ${error}`);
      return undefined;
    }
  }

  set<TValue>(key: string, value: TValue): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      this.logger.warn(`Failed to write "${key}" to local storage: ${error}`);
    }
  }

  delete(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      this.logger.warn(
        `Failed to delete "${key}" from local storage: ${error}`,
      );
    }
  }
}
