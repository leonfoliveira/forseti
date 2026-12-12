import { act } from "@testing-library/react";

import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { StaffAnnouncementsPage } from "@/app/[slug]/(dashboard)/announcements/StaffAnnouncementsPage";
import { Composition } from "@/config/composition";
import {
  MockAnnouncementResponseDTO,
  MockContestResponseDTO,
  MockStaffDashboardResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage",
  () => ({
    AnnouncementsPage: jest.fn(),
  }),
);

describe("StaffAnnouncementsPage", () => {
  it("should render common AnnouncementsPage with correct data", async () => {
    const announcements = [
      MockAnnouncementResponseDTO(),
      MockAnnouncementResponseDTO(),
    ];
    await renderWithProviders(<StaffAnnouncementsPage />, {
      staffDashboard: {
        announcements,
      },
    } as any);

    expect(AnnouncementsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        announcements,
      }),
      undefined,
    );
  });

  it("loads the announcements before the oldest one loaded", async () => {
    const dashboard = MockStaffDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockAnnouncementResponseDTO()];
    (Composition.announcementReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<StaffAnnouncementsPage />, {
      contest,
      staffDashboard: dashboard,
    });
    const props = (AnnouncementsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.announcementReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.announcements),
    );
    expect(store.getState().staffDashboard.announcements).toContainEqual(
      page[0],
    );
    expect(store.getState().staffDashboard.hasMore?.announcements).toBe(false);
  });
});
