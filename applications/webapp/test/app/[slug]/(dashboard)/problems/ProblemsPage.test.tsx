import { screen } from "@testing-library/react";

import ProblemsPage from "@/app/[slug]/(dashboard)/problems/ProblemsPage";
import { MemberType } from "@/domain/enumerate/MemberType";
import { MockSessionResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock("@/app/[slug]/(dashboard)/problems/AdminProblemsPage", () => ({
  AdminProblemsPage: () => <div data-testid="role-page">admin</div>,
}));
jest.mock("@/app/[slug]/(dashboard)/problems/ContestantProblemsPage", () => ({
  ContestantProblemsPage: () => <div data-testid="role-page">contestant</div>,
}));
jest.mock("@/app/[slug]/(dashboard)/problems/SpectatorProblemsPage", () => ({
  SpectatorProblemsPage: () => <div data-testid="role-page">spectator</div>,
}));
jest.mock("@/app/[slug]/(dashboard)/problems/JudgeProblemsPage", () => ({
  JudgeProblemsPage: () => <div data-testid="role-page">judge</div>,
}));
jest.mock("@/app/[slug]/(dashboard)/problems/StaffProblemsPage", () => ({
  StaffProblemsPage: () => <div data-testid="role-page">staff</div>,
}));
jest.mock("@/app/[slug]/(dashboard)/problems/AuditorProblemsPage", () => ({
  AuditorProblemsPage: () => <div data-testid="role-page">auditor</div>,
}));

describe("ProblemsPage", () => {
  it.each([
    [MemberType.ADMIN, "admin"],
    [MemberType.ROOT, "admin"],
    [MemberType.STAFF, "staff"],
    [MemberType.AUDITOR, "auditor"],
    [MemberType.JUDGE, "judge"],
    [MemberType.CONTESTANT, "contestant"],
    [MemberType.UNOFFICIAL_CONTESTANT, "contestant"],
    [null, "spectator"],
  ])("selects the role-specific view for %s", async (type, expected) => {
    await renderWithProviders(<ProblemsPage />, {
      session: MockSessionResponseDTO({
        member: { id: "member-1", name: "Member", type },
      } as any),
    });
    expect(screen.getByTestId("role-page")).toHaveTextContent(expected);
  });

  it("uses spectator problems without a session", async () => {
    await renderWithProviders(<ProblemsPage />, { session: null });
    expect(screen.getByTestId("role-page")).toHaveTextContent("spectator");
  });
});
