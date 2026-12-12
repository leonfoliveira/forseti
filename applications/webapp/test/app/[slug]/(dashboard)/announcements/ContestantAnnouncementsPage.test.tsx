import { act } from "@testing-library/react";

import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { ContestantAnnouncementsPage } from "@/app/[slug]/(dashboard)/announcements/ContestantAnnouncementsPage";
import { Composition } from "@/config/composition";
import {
  MockAnnouncementResponseDTO,
  MockContestantDashboardResponseDTO,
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

describe("ContestantAnnouncementsPage", () => {
  it("should render common AnnouncementsPage with correct data", async () => {
    const announcements = [
      MockAnnouncementResponseDTO(),
      MockAnnouncementResponseDTO(),
    ];
    await renderWithProviders(<ContestantAnnouncementsPage />, {
      contestantDashboard: {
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
    const dashboard = MockContestantDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockAnnouncementResponseDTO()];
    (Composition.announcementReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(
      <ContestantAnnouncementsPage />,
      {
        contest,
        contestantDashboard: dashboard,
      },
    );
    const props = (AnnouncementsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.announcementReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.announcements),
    );
    expect(store.getState().contestantDashboard.announcements).toContainEqual(
      page[0],
    );
    expect(store.getState().contestantDashboard.hasMore?.announcements).toBe(
      false,
    );
  });
});
