import { act } from "@testing-library/react";

import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { SpectatorAnnouncementsPage } from "@/app/[slug]/(dashboard)/announcements/SpectatorAnnouncementsPage";
import { Composition } from "@/config/composition";
import {
  MockAnnouncementResponseDTO,
  MockContestResponseDTO,
  MockSpectatorDashboardResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage",
  () => ({
    AnnouncementsPage: jest.fn(),
  }),
);

describe("SpectatorAnnouncementsPage", () => {
  it("should render common AnnouncementsPage with correct data", async () => {
    const announcements = [
      MockAnnouncementResponseDTO(),
      MockAnnouncementResponseDTO(),
    ];
    await renderWithProviders(<SpectatorAnnouncementsPage />, {
      spectatorDashboard: {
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
    const dashboard = MockSpectatorDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockAnnouncementResponseDTO()];
    (Composition.announcementReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(
      <SpectatorAnnouncementsPage />,
      {
        contest,
        spectatorDashboard: dashboard,
      },
    );
    const props = (AnnouncementsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.announcementReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.announcements),
    );
    expect(store.getState().spectatorDashboard.announcements).toContainEqual(
      page[0],
    );
    expect(store.getState().spectatorDashboard.hasMore?.announcements).toBe(
      false,
    );
  });
});
