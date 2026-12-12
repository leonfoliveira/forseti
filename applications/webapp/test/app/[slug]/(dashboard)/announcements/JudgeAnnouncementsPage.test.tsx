import { act } from "@testing-library/react";

import { AnnouncementsPage } from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage";
import { JudgeAnnouncementsPage } from "@/app/[slug]/(dashboard)/announcements/JudgeAnnouncementsPage";
import { Composition } from "@/config/composition";
import {
  MockAnnouncementResponseDTO,
  MockContestResponseDTO,
  MockJudgeDashboardResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementsPage",
  () => ({
    AnnouncementsPage: jest.fn(),
  }),
);

describe("JudgeAnnouncementsPage", () => {
  it("should render common AnnouncementsPage with correct data", async () => {
    const announcements = [
      MockAnnouncementResponseDTO(),
      MockAnnouncementResponseDTO(),
    ];
    await renderWithProviders(<JudgeAnnouncementsPage />, {
      judgeDashboard: {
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
    const dashboard = MockJudgeDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockAnnouncementResponseDTO()];
    (Composition.announcementReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<JudgeAnnouncementsPage />, {
      contest,
      judgeDashboard: dashboard,
    });
    const props = (AnnouncementsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.announcementReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.announcements),
    );
    expect(store.getState().judgeDashboard.announcements).toContainEqual(
      page[0],
    );
    expect(store.getState().judgeDashboard.hasMore?.announcements).toBe(false);
  });
});
