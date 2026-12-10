import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { AuditorAnnouncementsPage } from "@/app/[slug]/(dashboard)/announcements/AuditorAnnouncementsPage";
import { MockAnnouncementResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage",
  () => ({
    AnnouncementsPage: jest.fn(),
  }),
);

describe("AuditorAnnouncementsPage", () => {
  it("renders announcements without the create action", async () => {
    const announcements = [
      MockAnnouncementResponseDTO(),
      MockAnnouncementResponseDTO(),
    ];
    await renderWithProviders(<AuditorAnnouncementsPage />, {
      auditorDashboard: {
        announcements,
      },
    } as any);

    expect(AnnouncementsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        announcements,
      }),
      undefined,
    );
    expect(
      (AnnouncementsPage as jest.Mock).mock.calls.at(-1)[0].onCreate,
    ).toBeUndefined();
  });
});
