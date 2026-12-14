import { EntityUtil } from "@/util/EntityUtil";

type Entity = { id: string; version: number };

/**
 * The dashboard lists that are loaded one page at a time, newest first.
 */
export type PaginatedList =
  | "submissions"
  | "memberSubmissions"
  | "announcements"
  | "clarifications"
  | "printRequests"
  | "balloons";

/**
 * Whether each paginated list of a dashboard may have older items not loaded yet.
 */
export type HasMore = Partial<Record<PaginatedList, boolean>>;

/**
 * A page of one of the paginated lists of a dashboard state `S`.
 */
export type DashboardPage<S, K extends PaginatedList & keyof S> = {
  [P in K]: { list: P; items: S[P] };
}[K];

/**
 * Lists are paginated with a cursor: the id of the oldest item received. Ids are UUIDv7, so comparing them as
 * strings orders them by creation time, as core does.
 */
export class PaginationUtil {
  /**
   * Number of items core returns in each page, including the first page in the dashboard.
   */
  static readonly PAGE_SIZE = 50;

  /**
   * Whether a page was full, so older items may exist.
   *
   * @param page - The items of the page.
   * @returns True if the page has as many items as a page can hold.
   */
  static hasMore(page: unknown[]): boolean {
    return page.length >= PaginationUtil.PAGE_SIZE;
  }

  /**
   * Computes which paginated lists of a dashboard response may have older items.
   *
   * @param dashboard - The dashboard response, whose lists hold the newest page.
   * @returns Whether each paginated list present in the response may have older items.
   */
  static hasMoreOf(
    dashboard: Partial<Record<PaginatedList, unknown[]>>,
  ): HasMore {
    const hasMore: HasMore = {};
    for (const [list, items] of Object.entries(dashboard)) {
      if (PaginationUtil.isPaginatedList(list) && Array.isArray(items)) {
        hasMore[list] = PaginationUtil.hasMore(items);
      }
    }
    return hasMore;
  }

  /**
   * Finds the cursor to load the page before the given items.
   *
   * @param items - The items already received.
   * @returns The id of the oldest item, or undefined if there are none.
   */
  static oldestId(items: { id: string }[] | undefined): string | undefined {
    return (items ?? []).reduce<string | undefined>(
      (oldest, item) =>
        oldest === undefined || item.id < oldest ? item.id : oldest,
      undefined,
    );
  }

  /**
   * Merges an entity received live into a paginated list. An unknown entity older than every loaded one is left
   * out while older pages remain, since it will come with its page and the cursor must stay the oldest loaded id.
   *
   * @param array - The loaded items.
   * @param item - The entity to merge.
   * @param hasMore - Whether older pages remain.
   * @returns The merged list.
   */
  static merge<T extends Entity>(
    array: T[] | undefined,
    item: T,
    hasMore: boolean | undefined,
  ): T[] {
    return PaginationUtil.mergeBatch(array, [item], hasMore);
  }

  /**
   * Merges entities received live into a paginated list, with the rule of {@link PaginationUtil.merge}.
   *
   * @param array - The loaded items.
   * @param items - The entities to merge.
   * @param hasMore - Whether older pages remain.
   * @returns The merged list.
   */
  static mergeBatch<T extends Entity>(
    array: T[] | undefined,
    items: T[],
    hasMore: boolean | undefined,
  ): T[] {
    const oldest = PaginationUtil.oldestId(array);
    const known = new Set((array ?? []).map((e) => e.id));
    const accepted =
      hasMore && oldest !== undefined
        ? items.filter((item) => known.has(item.id) || item.id > oldest)
        : items;
    return EntityUtil.mergeBatch(array, accepted);
  }

  /**
   * Appends an older page to a paginated list of a dashboard state and records whether more pages remain.
   *
   * @param state - The dashboard state to update.
   * @param page - The list and the items of its page.
   */
  static appendPage<
    S extends { hasMore?: HasMore },
    K extends PaginatedList & keyof S,
  >(state: S, page: { list: K; items: Entity[] }): void {
    const lists = state as unknown as Record<K, Entity[]>;
    lists[page.list] = EntityUtil.mergeBatch(lists[page.list], page.items);
    state.hasMore = {
      ...state.hasMore,
      [page.list]: PaginationUtil.hasMore(page.items),
    };
  }

  private static isPaginatedList(key: string): key is PaginatedList {
    return [
      "submissions",
      "memberSubmissions",
      "announcements",
      "clarifications",
      "printRequests",
      "balloons",
    ].includes(key);
  }
}
