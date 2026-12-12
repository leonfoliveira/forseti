import { render, screen } from "@testing-library/react";

import { LoadingPage } from "@/app/_lib/component/page/LoadingPage";
import { renderWithProviders } from "@/test/render-with-providers";

describe("LoadingPage", () => {
  it("shows the loading indicator and announces it", async () => {
    await renderWithProviders(<LoadingPage />);

    expect(screen.getByTestId("loader")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
  });

  it("announces loading before the translations are ready", () => {
    render(<LoadingPage />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading");
  });
});
