import { screen } from "@testing-library/react";

import BalloonsPage from "@/app/[slug]/(dashboard)/balloons/BalloonsPage";
import { MemberType } from "@/domain/enumerate/MemberType";
import {
  MockContestResponseDTO,
  MockSessionResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock("@/app/[slug]/(dashboard)/balloons/AdminBalloonsPage", () => ({
  AdminBalloonsPage: () => <div data-testid="admin-balloons-page" />,
}));
jest.mock("@/app/[slug]/(dashboard)/balloons/StaffBalloonsPage", () => ({
  StaffBalloonsPage: () => <div data-testid="staff-balloons-page" />,
}));
jest.mock("@/app/[slug]/(dashboard)/balloons/AuditorBalloonsPage", () => ({
  AuditorBalloonsPage: () => <div data-testid="auditor-balloons-page" />,
}));
jest.mock("@/app/error/NotFoundPage", () => ({
  __esModule: true,
  default: () => <div data-testid="not-found-page" />,
}));

describe("BalloonsPage", () => {
  it.each([
    [MemberType.ROOT, "admin-balloons-page"],
    [MemberType.ADMIN, "admin-balloons-page"],
    [MemberType.STAFF, "staff-balloons-page"],
    [MemberType.AUDITOR, "auditor-balloons-page"],
  ])("renders the page of %s", async (type, testId) => {
    await renderWithProviders(<BalloonsPage />, {
      session: MockSessionResponseDTO({ member: { type } } as never),
      contest: MockContestResponseDTO(),
    });

    expect(screen.getByTestId(testId)).toBeInTheDocument();
  });

  it.each([MemberType.JUDGE, MemberType.CONTESTANT])(
    "sends %s to the forbidden page",
    async (type) => {
      await renderWithProviders(<BalloonsPage />, {
        session: MockSessionResponseDTO({ member: { type } } as never),
        contest: MockContestResponseDTO(),
      });

      expect(
        screen.queryByTestId("staff-balloons-page"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("admin-balloons-page"),
      ).not.toBeInTheDocument();
    },
  );

  it("shows not found when the balloon queue is disabled", async () => {
    const contest = MockContestResponseDTO();
    await renderWithProviders(<BalloonsPage />, {
      session: MockSessionResponseDTO({
        member: { type: MemberType.STAFF },
      } as never),
      contest: {
        ...contest,
        settings: { ...contest.settings, isBalloonEnabled: false },
      },
    });

    expect(screen.getByTestId("not-found-page")).toBeInTheDocument();
  });
});
