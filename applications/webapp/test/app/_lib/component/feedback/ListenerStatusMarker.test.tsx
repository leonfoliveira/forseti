import { screen } from "@testing-library/react";

import { ListenerStatusMarker } from "@/app/_lib/component/feedback/ListenerStatusMarker";
import { ListenerStatus } from "@/domain/enumerate/ListenerStatus";
import { renderWithProviders } from "@/test/render-with-providers";

describe("ListenerStatusMarker", () => {
  it.each(Object.values(ListenerStatus))(
    "exposes the %s status without rendering anything visible",
    async (status) => {
      await renderWithProviders(<ListenerStatusMarker status={status} />);

      const marker = screen.getByTestId("listener-status");
      expect(marker).toHaveAttribute("data-status", status);
      expect(marker).not.toBeVisible();
    },
  );
});
