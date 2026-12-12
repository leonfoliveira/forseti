import { useAppStore } from "@/app/_lib/store/Store";
import { PaginationUtil } from "@/util/PaginationUtil";

/**
 * Builds the loader of the next page of a paginated list of the current contest: it fetches the items older than
 * the oldest one loaded and hands the page over.
 *
 * @param items - The items loaded so far.
 * @param fetchPage - Fetches the page of items before a cursor in a contest.
 * @param onPage - Receives the fetched page, usually to append it to the dashboard state.
 * @returns A function that loads the next page.
 */
export function useLoadMore<T extends { id: string }>(
  items: T[] | undefined,
  fetchPage: (contestId: string, before?: string) => Promise<T[]>,
  onPage: (items: T[]) => void,
): () => Promise<void> {
  const store = useAppStore();

  return async () => {
    const contestId = store.getState().contest.id;
    const page = await fetchPage(contestId, PaginationUtil.oldestId(items));
    onPage(page);
  };
}
