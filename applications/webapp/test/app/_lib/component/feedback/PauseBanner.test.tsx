import { screen } from "@testing-library/react";

import { PauseBanner } from "@/app/_lib/component/feedback/PauseBanner";
import { renderWithProviders } from "@/test/render-with-providers";

describe("PauseBanner", () => {
  it("explains that the contest is paused", async () => {
    await renderWithProviders(<PauseBanner />);
    expect(screen.getByTestId("pause-banner")).toHaveTextContent(
      "Contest paused",
    );
  });

  it("is announced to screen readers as a status", async () => {
    await renderWithProviders(<PauseBanner />);
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});
