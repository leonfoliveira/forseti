import { screen } from "@testing-library/react";

import PrintRequestsPage from "@/app/[slug]/(dashboard)/printRequests/PrintRequestsPage";
import { MemberType } from "@/domain/enumerate/MemberType";
import {
  MockContestResponseDTO,
  MockSessionResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/printRequests/AdminPrintRequestsPage",
  () => ({
    AdminPrintRequestsPage: () => (
      <div data-testid="admin-print-requests-page" />
    ),
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/printRequests/StaffPrintRequestsPage",
  () => ({
    StaffPrintRequestsPage: () => (
      <div data-testid="staff-print-requests-page" />
    ),
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/printRequests/AuditorPrintRequestsPage",
  () => ({
    AuditorPrintRequestsPage: () => (
      <div data-testid="auditor-print-requests-page" />
    ),
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/printRequests/ContestantPrintRequestsPage",
  () => ({
    ContestantPrintRequestsPage: () => (
      <div data-testid="contestant-print-requests-page" />
    ),
  }),
);
jest.mock("@/app/error/NotFoundPage", () => ({
  __esModule: true,
  default: () => <div data-testid="not-found-page" />,
}));

describe("PrintRequestsPage", () => {
  it("should render admin page when member is admin", async () => {
    const session = MockSessionResponseDTO({
      member: { type: MemberType.ADMIN },
    } as never);

    await renderWithProviders(<PrintRequestsPage />, {
      session,
      contest: MockContestResponseDTO(),
    });

    expect(screen.getByTestId("admin-print-requests-page")).toBeInTheDocument();
  });

  it("should render staff page when member is staff", async () => {
    const session = MockSessionResponseDTO({
      member: { type: MemberType.STAFF },
    } as never);

    await renderWithProviders(<PrintRequestsPage />, {
      session,
      contest: MockContestResponseDTO(),
    });

    expect(screen.getByTestId("staff-print-requests-page")).toBeInTheDocument();
  });

  it("should render auditor page when member is auditor", async () => {
    const session = MockSessionResponseDTO({
      member: { type: MemberType.AUDITOR },
    } as never);

    await renderWithProviders(<PrintRequestsPage />, {
      session,
      contest: MockContestResponseDTO(),
    });

    expect(
      screen.getByTestId("auditor-print-requests-page"),
    ).toBeInTheDocument();
  });

  it("should render contestant page when member is contestant", async () => {
    const session = MockSessionResponseDTO({
      member: { type: MemberType.CONTESTANT },
    } as never);

    await renderWithProviders(<PrintRequestsPage />, {
      session,
      contest: MockContestResponseDTO(),
    });

    expect(
      screen.getByTestId("contestant-print-requests-page"),
    ).toBeInTheDocument();
  });

  it("should render contestant page when member is unofficial contestant", async () => {
    const session = MockSessionResponseDTO({
      member: { type: MemberType.UNOFFICIAL_CONTESTANT },
    } as never);

    await renderWithProviders(<PrintRequestsPage />, {
      session,
      contest: MockContestResponseDTO(),
    });

    expect(
      screen.getByTestId("contestant-print-requests-page"),
    ).toBeInTheDocument();
  });

  it("should navigate to forbidden page when member is not allowed", async () => {
    const session = MockSessionResponseDTO({
      member: { type: MemberType.JUDGE },
    } as never);

    await renderWithProviders(<PrintRequestsPage />, {
      session,
      contest: MockContestResponseDTO(),
    });

    expect(screen.getByTestId("navigate")).toBeInTheDocument();
  });

  it("should render not found page when print request is disabled", async () => {
    const session = MockSessionResponseDTO({
      member: { type: MemberType.ADMIN },
    } as never);
    const contest = MockContestResponseDTO();
    contest.settings.isPrintRequestEnabled = false;

    await renderWithProviders(<PrintRequestsPage />, {
      session,
      contest,
    });

    expect(screen.getByTestId("not-found-page")).toBeInTheDocument();
  });
});
