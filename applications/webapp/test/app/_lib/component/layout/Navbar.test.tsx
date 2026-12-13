import { screen } from "@testing-library/react";

import { Navbar } from "@/app/_lib/component/layout/Navbar";
import { routes } from "@/config/routes";
import { MemberType } from "@/domain/enumerate/MemberType";
import { expectNoA11yViolations } from "@/test/a11y/axe";
import { location } from "@/test/jest.setup";
import {
  MockContestResponseDTO,
  MockSessionResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

describe("Navbar", () => {
  it("renders all tabs for admin user", async () => {
    await renderWithProviders(<Navbar />, {
      session: MockSessionResponseDTO({
        member: { id: "member-1", name: "Admin", type: MemberType.ADMIN },
      }),
      contest: MockContestResponseDTO(),
    });

    expect(screen.getByTestId("tab-leaderboard")).toBeInTheDocument();
    expect(screen.getByTestId("tab-problems")).toBeInTheDocument();
    expect(screen.getByTestId("tab-submissions")).toBeInTheDocument();
    expect(screen.getByTestId("tab-announcements")).toBeInTheDocument();
    expect(screen.getByTestId("tab-clarifications")).toBeInTheDocument();
    expect(screen.getByTestId("tab-print-requests")).toBeInTheDocument();
    expect(screen.getByTestId("tab-settings")).toBeInTheDocument();
    expect(screen.getByTestId("tab-about")).toBeInTheDocument();
  });

  it("renders every tab but settings for auditor user", async () => {
    await renderWithProviders(<Navbar />, {
      session: MockSessionResponseDTO({
        member: { id: "member-1", name: "Auditor", type: MemberType.AUDITOR },
      }),
      contest: MockContestResponseDTO(),
    });

    expect(screen.getByTestId("tab-leaderboard")).toBeInTheDocument();
    expect(screen.getByTestId("tab-problems")).toBeInTheDocument();
    expect(screen.getByTestId("tab-submissions")).toBeInTheDocument();
    expect(screen.getByTestId("tab-announcements")).toBeInTheDocument();
    expect(screen.getByTestId("tab-clarifications")).toBeInTheDocument();
    expect(screen.getByTestId("tab-print-requests")).toBeInTheDocument();
    expect(screen.queryByTestId("tab-settings")).not.toBeInTheDocument();
    expect(screen.getByTestId("tab-about")).toBeInTheDocument();
  });

  it("hides clarifications tab if not enabled", async () => {
    await renderWithProviders(<Navbar />, {
      session: MockSessionResponseDTO({
        member: { id: "member-1", name: "Admin", type: MemberType.ADMIN },
      }),
      contest: {
        settings: {
          isClarificationEnabled: false,
        },
      } as never,
    });

    expect(screen.queryByTestId("tab-clarifications")).not.toBeInTheDocument();
  });

  it("hides print requests tab if not enabled", async () => {
    await renderWithProviders(<Navbar />, {
      session: MockSessionResponseDTO({
        member: { id: "member-1", name: "Admin", type: MemberType.ADMIN },
      }),
      contest: MockContestResponseDTO({
        settings: {
          ...MockContestResponseDTO().settings,
          isPrintRequestEnabled: false,
          isBalloonEnabled: true,
        },
      }),
    });

    expect(screen.queryByTestId("tab-print-requests")).not.toBeInTheDocument();
  });

  it("hides print requests tab if member type is not allowed", async () => {
    await renderWithProviders(<Navbar />, {
      session: MockSessionResponseDTO({
        member: {
          id: "member-1",
          name: "Contestant",
          type: MemberType.JUDGE,
        },
      }),
      contest: MockContestResponseDTO(),
    });

    expect(screen.queryByTestId("tab-print-requests")).not.toBeInTheDocument();
  });

  it("hides settings tab for non-admin users", async () => {
    await renderWithProviders(<Navbar />, {
      session: MockSessionResponseDTO({
        member: {
          id: "member-1",
          name: "Contestant",
          type: MemberType.CONTESTANT,
        },
      }),
      contest: MockContestResponseDTO(),
    });

    expect(screen.queryByTestId("tab-settings")).not.toBeInTheDocument();
  });

  it("is a navigation landmark of links that marks the current page", async () => {
    const contest = MockContestResponseDTO();
    location.pathname = routes.CONTEST_PROBLEMS(contest.slug);

    await renderWithProviders(<Navbar />, {
      session: MockSessionResponseDTO(),
      contest,
    });

    expect(
      screen.getByRole("navigation", { name: "Contest pages" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Problems" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      screen.getByRole("link", { name: "Leaderboard" }),
    ).not.toHaveAttribute("aria-current");
    expect(screen.getByTestId("tab-problems")).toHaveAttribute(
      "href",
      routes.CONTEST_PROBLEMS(contest.slug),
    );

    location.pathname = "/";
  });

  it("has no accessibility violations", async () => {
    const { container } = await renderWithProviders(<Navbar />, {
      session: MockSessionResponseDTO(),
      contest: MockContestResponseDTO(),
    });

    await expectNoA11yViolations(container);
  });

  it.each([
    MemberType.ROOT,
    MemberType.ADMIN,
    MemberType.STAFF,
    MemberType.AUDITOR,
  ])("shows the balloons tab to %s", async (type) => {
    await renderWithProviders(<Navbar />, {
      session: MockSessionResponseDTO({
        member: { id: "member-1", name: "Member", type },
      }),
      contest: MockContestResponseDTO(),
    });

    expect(screen.getByTestId("tab-balloons")).toBeInTheDocument();
  });

  it.each([
    MemberType.JUDGE,
    MemberType.CONTESTANT,
    MemberType.UNOFFICIAL_CONTESTANT,
  ])("hides the balloons tab from %s", async (type) => {
    await renderWithProviders(<Navbar />, {
      session: MockSessionResponseDTO({
        member: { id: "member-1", name: "Member", type },
      }),
      contest: MockContestResponseDTO(),
    });

    expect(screen.queryByTestId("tab-balloons")).not.toBeInTheDocument();
  });

  it("hides the balloons tab when the balloon queue is disabled", async () => {
    const contest = MockContestResponseDTO();
    await renderWithProviders(<Navbar />, {
      session: MockSessionResponseDTO({
        member: { id: "member-1", name: "Staff", type: MemberType.STAFF },
      }),
      contest: {
        ...contest,
        settings: { ...contest.settings, isBalloonEnabled: false },
      },
    });

    expect(screen.queryByTestId("tab-balloons")).not.toBeInTheDocument();
  });
});
