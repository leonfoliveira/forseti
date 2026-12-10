
import { ProblemsPage } from "@/app/[slug]/(dashboard)/_common/problems/ProblemsPage";
import { AuditorProblemsPage } from "@/app/[slug]/(dashboard)/problems/AuditorProblemsPage";
import { MockAuditorDashboardResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock("@/app/[slug]/(dashboard)/_common/problems/ProblemsPage", () => ({
  ProblemsPage: jest.fn(),
}));

describe("AuditorProblemsPage", () => {
  it("passes auditor problems and allows test-case downloads", async () => {
    const auditorDashboard = MockAuditorDashboardResponseDTO();

    await renderWithProviders(<AuditorProblemsPage />, {
      auditorDashboard,
    });

    expect(ProblemsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        problems: auditorDashboard.problems,
        canDownloadTestCases: true,
      }),
      undefined,
    );
  });
});
