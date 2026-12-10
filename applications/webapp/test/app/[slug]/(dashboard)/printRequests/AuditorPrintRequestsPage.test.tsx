import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";
import { AuditorPrintRequestsPage } from "@/app/[slug]/(dashboard)/printRequests/AuditorPrintRequestsPage";
import { MockAuditorDashboardResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage",
  () => ({
    PrintRequestsPage: jest.fn(),
  }),
);

describe("AuditorPrintRequestsPage", () => {
  it("renders print requests without create or update actions", async () => {
    const auditorDashboard = MockAuditorDashboardResponseDTO();

    await renderWithProviders(<AuditorPrintRequestsPage />, {
      auditorDashboard,
    });

    expect(PrintRequestsPage).toHaveBeenCalledWith(
      {
        members: auditorDashboard.members,
        printRequests: auditorDashboard.printRequests,
      },
      undefined,
    );
  });
});
