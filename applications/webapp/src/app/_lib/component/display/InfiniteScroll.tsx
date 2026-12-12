import { RotateCwIcon } from "lucide-react";
import React, { useEffect } from "react";
import { useInView } from "react-intersection-observer";

import { AsyncButton } from "@/app/_lib/component/form/AsyncButton";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Spinner } from "@/app/_lib/component/shadcn/spinner";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { Composition } from "@/config/composition";

type Props = {
  /**
   * Whether older items may exist. Nothing is rendered when false.
   */
  hasMore: boolean | undefined;
  /**
   * Loads the next page of older items.
   */
  onLoadMore: () => Promise<void>;
};

/**
 * Placed after a list, loads its next page when it scrolls into view. Shows a spinner while loading and, when a
 * page fails to load, a message with a button to retry.
 */
export function InfiniteScroll({ hasMore, onLoadMore }: Props) {
  const loadState = useLoadableState();
  const { ref, inView } = useInView({ rootMargin: "200px" });

  async function loadMore() {
    loadState.start();
    try {
      await onLoadMore();
      loadState.finish();
    } catch (error) {
      Composition.logger.error("Failed to load the next page", error);
      await loadState.fail(error, { default: () => undefined });
    }
  }

  useEffect(() => {
    if (inView && hasMore && !loadState.isLoading && !loadState.error) {
      loadMore();
    }
  }, [inView, hasMore, loadState.isLoading, loadState.error]);

  if (!hasMore) {
    return null;
  }

  return (
    <div
      ref={ref}
      className="flex w-full flex-col items-center gap-2 py-4"
      data-testid="infinite-scroll"
    >
      {loadState.error ? (
        <>
          <p role="alert" className="text-destructive text-sm">
            <FormattedMessage id="_lib.component.display.InfiniteScroll.error" />
          </p>
          <AsyncButton
            variant="outline"
            size="sm"
            onClick={loadMore}
            icon={<RotateCwIcon />}
            data-testid="infinite-scroll-retry"
          >
            <FormattedMessage id="_lib.component.display.InfiniteScroll.retry" />
          </AsyncButton>
        </>
      ) : (
        <Spinner
          className="text-muted-foreground"
          data-testid="infinite-scroll-loading"
        />
      )}
    </div>
  );
}
