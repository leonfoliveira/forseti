import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { AuditorClarificationsPage } from "@/app/[slug]/(dashboard)/clarifications/AuditorClarificationsPage";
import { MockAuditorDashboardResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage",
  () => ({
    ClarificationsPage: jest.fn(),
  }),
);

describe("AuditorClarificationsPage", () => {
  it("renders all clarifications without answer, publish or create actions", async () => {
    const auditorDashboard = MockAuditorDashboardResponseDTO();

    await renderWithProviders(<AuditorClarificationsPage />, {
      auditorDashboard,
    });

    expect(ClarificationsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        members: auditorDashboard.members,
        problems: auditorDashboard.problems,
        clarifications: auditorDashboard.clarifications,
      }),
      undefined,
    );
    const props = (ClarificationsPage as jest.Mock).mock.calls.at(-1)[0];
    expect(props.onCreate).toBeUndefined();
    expect(props.onAnswer).toBeUndefined();
    expect(props.onPublish).toBeUndefined();
  });
});
