import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { AuditorSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/AuditorSubmissionsPage";
import { MockAuditorDashboardResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage",
  () => ({
    SubmissionsPage: jest.fn(),
  }),
);

describe("AuditorSubmissionsPage", () => {
  it("passes auditor submissions with read-only access to code and executions", async () => {
    const auditorDashboard = MockAuditorDashboardResponseDTO();

    await renderWithProviders(<AuditorSubmissionsPage />, {
      auditorDashboard,
    });

    expect(SubmissionsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        members: auditorDashboard.members,
        submissions: auditorDashboard.submissions,
        problems: auditorDashboard.problems,
        canDownloadAny: true,
        canViewExecutions: true,
      }),
      undefined,
    );
    const props = (SubmissionsPage as jest.Mock).mock.calls.at(-1)[0];
    expect(props.onCreate).toBeUndefined();
    expect(props.onEdit).toBeUndefined();
    expect(props.onResubmitAll).toBeUndefined();
    expect(props.onCreatePrintRequest).toBeUndefined();
  });
});
