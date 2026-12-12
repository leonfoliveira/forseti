import { screen } from "@testing-library/react";

import { SkipLink } from "@/app/_lib/component/layout/SkipLink";
import { MAIN_CONTENT_ID } from "@/app/_lib/component/page/Page";
import { renderWithProviders } from "@/test/render-with-providers";

describe("SkipLink", () => {
  it("links to the main content", async () => {
    await renderWithProviders(<SkipLink />);

    expect(
      screen.getByRole("link", { name: "Skip to main content" }),
    ).toHaveAttribute("href", `#${MAIN_CONTENT_ID}`);
  });
});
