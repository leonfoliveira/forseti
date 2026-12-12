import { act } from "@testing-library/react";

import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { JudgeSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/JudgeSubmissionsPage";
import { Composition } from "@/config/composition";
import {
  MockContestResponseDTO,
  MockJudgeDashboardResponseDTO,
  MockSubmissionWithCodeAndExecutionsResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage",
  () => ({
    SubmissionsPage: jest.fn(),
  }),
);

describe("JudgeSubmissionsPage", () => {
  it("passes judge submissions and enables viewing and editing", async () => {
    const judgeDashboard = MockJudgeDashboardResponseDTO();

    await renderWithProviders(<JudgeSubmissionsPage />, {
      judgeDashboard,
    });

    expect(SubmissionsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        submissions: judgeDashboard.submissions,
        problems: judgeDashboard.problems,
        canDownloadAny: true,
        canViewExecutions: true,
        warnPendingJudging: true,
      }),
      undefined,
    );
    expect(
      (SubmissionsPage as jest.Mock).mock.calls.at(-1)[0].onResubmitAll,
    ).toBeUndefined();
  });

  it("loads the submissions before the oldest one loaded", async () => {
    const dashboard = MockJudgeDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockSubmissionWithCodeAndExecutionsResponseDTO()];
    (Composition.submissionReader.listFull as jest.Mock).mockResolvedValue(
      page,
    );

    const { store } = await renderWithProviders(<JudgeSubmissionsPage />, {
      contest,
      judgeDashboard: dashboard,
    });
    const props = (SubmissionsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.submissionReader.listFull).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.submissions),
    );
    expect(store.getState().judgeDashboard.submissions).toContainEqual(page[0]);
    expect(store.getState().judgeDashboard.hasMore?.submissions).toBe(false);
  });
});
