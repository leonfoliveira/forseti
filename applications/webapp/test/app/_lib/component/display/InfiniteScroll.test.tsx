import { act, fireEvent, screen } from "@testing-library/react";
import { mockAllIsIntersecting } from "react-intersection-observer/test-utils";

import { InfiniteScroll } from "@/app/_lib/component/display/InfiniteScroll";
import { expectNoA11yViolations } from "@/test/a11y/axe";
import { renderWithProviders } from "@/test/render-with-providers";

describe("InfiniteScroll", () => {
  it("renders nothing when there are no more items", async () => {
    const onLoadMore = jest.fn();

    await renderWithProviders(
      <InfiniteScroll hasMore={false} onLoadMore={onLoadMore} />,
    );
    await act(async () => mockAllIsIntersecting(true));

    expect(screen.queryByTestId("infinite-scroll")).not.toBeInTheDocument();
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it("does not load before it scrolls into view", async () => {
    const onLoadMore = jest.fn().mockResolvedValue(undefined);

    await renderWithProviders(
      <InfiniteScroll hasMore onLoadMore={onLoadMore} />,
    );
    await act(async () => mockAllIsIntersecting(false));

    expect(onLoadMore).not.toHaveBeenCalled();
    expect(screen.getByTestId("infinite-scroll-loading")).toBeInTheDocument();
  });

  it("keeps loading pages while it stays in view", async () => {
    const onLoadMore = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockReturnValue(new Promise(() => {}));

    await renderWithProviders(
      <InfiniteScroll hasMore onLoadMore={onLoadMore} />,
    );
    await act(async () => mockAllIsIntersecting(true));

    expect(onLoadMore).toHaveBeenCalledTimes(2);
  });

  it("shows an error with a retry button when a page fails to load", async () => {
    const onLoadMore = jest
      .fn()
      .mockRejectedValueOnce(new Error("network"))
      .mockReturnValue(new Promise(() => {}));

    const { container } = await renderWithProviders(
      <InfiniteScroll hasMore onLoadMore={onLoadMore} />,
    );
    await act(async () => mockAllIsIntersecting(true));

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    await expectNoA11yViolations(container);

    await act(async () => {
      fireEvent.click(screen.getByTestId("infinite-scroll-retry"));
    });

    expect(onLoadMore).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
