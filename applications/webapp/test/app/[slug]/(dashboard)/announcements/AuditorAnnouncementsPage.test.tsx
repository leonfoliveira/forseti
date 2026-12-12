import { act } from "@testing-library/react";

import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { AuditorAnnouncementsPage } from "@/app/[slug]/(dashboard)/announcements/AuditorAnnouncementsPage";
import { Composition } from "@/config/composition";
import {
  MockAnnouncementResponseDTO,
  MockAuditorDashboardResponseDTO,
  MockContestResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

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

  it("loads the announcements before the oldest one loaded", async () => {
    const dashboard = MockAuditorDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockAnnouncementResponseDTO()];
    (Composition.announcementReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<AuditorAnnouncementsPage />, {
      contest,
      auditorDashboard: dashboard,
    });
    const props = (AnnouncementsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.announcementReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.announcements),
    );
    expect(store.getState().auditorDashboard.announcements).toContainEqual(
      page[0],
    );
    expect(store.getState().auditorDashboard.hasMore?.announcements).toBe(
      false,
    );
  });
});
