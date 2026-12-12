import { screen } from "@testing-library/react";

import { MAIN_CONTENT_ID, Page } from "@/app/_lib/component/page/Page";
import { expectNoA11yViolations } from "@/test/a11y/axe";
import { location } from "@/test/jest.setup";
import { renderWithProviders } from "@/test/render-with-providers";

describe("Page", () => {
  afterEach(() => {
    delete (location as { key?: string }).key;
  });

  it("sets page metadata and renders its children in the main landmark", async () => {
    await renderWithProviders(
      <Page title="brand" description="brand">
        <p data-testid="page-child">Content</p>
      </Page>,
    );

    expect(document.querySelector("title")).toHaveTextContent("Forseti");
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute(
      "content",
      "Forseti",
    );
    expect(screen.getByRole("main")).toContainElement(
      screen.getByTestId("page-child"),
    );
    expect(screen.getByRole("main")).toHaveAttribute("id", MAIN_CONTENT_ID);
  });

  it("renders a heading that names the main landmark", async () => {
    await renderWithProviders(
      <Page
        title="brand"
        description="brand"
        heading="_lib.component.layout.Navbar.leaderboard"
      >
        <p>Content</p>
      </Page>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Leaderboard" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("main", { name: "Leaderboard" }),
    ).toBeInTheDocument();
  });

  it("keeps the browser's focus on the first page loaded", async () => {
    (location as { key?: string }).key = "default";

    await renderWithProviders(
      <Page title="brand" description="brand">
        <p>Content</p>
      </Page>,
    );

    expect(screen.getByRole("main")).not.toHaveFocus();
  });

  it("moves focus to the main landmark after navigating from another page", async () => {
    (location as { key?: string }).key = "abc123";

    await renderWithProviders(
      <Page title="brand" description="brand">
        <p>Content</p>
      </Page>,
    );

    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("has no accessibility violations", async () => {
    const { container } = await renderWithProviders(
      <Page
        title="brand"
        description="brand"
        heading="_lib.component.layout.Navbar.leaderboard"
      >
        <p>Content</p>
      </Page>,
    );

    await expectNoA11yViolations(container);
  });
});
