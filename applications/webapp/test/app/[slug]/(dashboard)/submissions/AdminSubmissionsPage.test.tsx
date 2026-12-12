import { act } from "@testing-library/react";

import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { AdminSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/AdminSubmissionsPage";
import { Composition } from "@/config/composition";
import {
  MockAdminDashboardResponseDTO,
  MockContestResponseDTO,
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

describe("AdminSubmissionsPage", () => {
  it("passes admin submission data and enables viewing and editing", async () => {
    const adminDashboard = MockAdminDashboardResponseDTO();

    await renderWithProviders(<AdminSubmissionsPage />, {
      adminDashboard,
    });

    expect(SubmissionsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        submissions: adminDashboard.submissions,
        problems: adminDashboard.problems,
        canDownloadAny: true,
        canViewExecutions: true,
        warnPendingJudging: true,
      }),
      undefined,
    );
  });

  it("merges the submissions resubmitted in bulk into the dashboard", async () => {
    const adminDashboard = MockAdminDashboardResponseDTO();
    const existing = adminDashboard.submissions[0];
    const resubmitted = {
      ...existing,
      version: existing.version + 1,
    };

    const { store } = await renderWithProviders(<AdminSubmissionsPage />, {
      adminDashboard,
    });
    const props = (SubmissionsPage as jest.Mock).mock.calls.at(-1)[0];
    act(() => {
      props.onResubmitAll([
        resubmitted,
        MockSubmissionWithCodeAndExecutionsResponseDTO(),
      ]);
    });

    expect(store.getState().adminDashboard.submissions).toContainEqual(
      resubmitted,
    );
    expect(store.getState().adminDashboard.submissions).toHaveLength(
      adminDashboard.submissions.length + 1,
    );
  });

  it("loads the submissions before the oldest one loaded", async () => {
    const dashboard = MockAdminDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockSubmissionWithCodeAndExecutionsResponseDTO()];
    (Composition.submissionReader.listFull as jest.Mock).mockResolvedValue(
      page,
    );

    const { store } = await renderWithProviders(<AdminSubmissionsPage />, {
      contest,
      adminDashboard: dashboard,
    });
    const props = (SubmissionsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.submissionReader.listFull).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.submissions),
    );
    expect(store.getState().adminDashboard.submissions).toContainEqual(page[0]);
    expect(store.getState().adminDashboard.hasMore?.submissions).toBe(false);
  });
});
