import { act } from "@testing-library/react";

import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { AuditorSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/AuditorSubmissionsPage";
import { Composition } from "@/config/composition";
import {
  MockAuditorDashboardResponseDTO,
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

  it("loads the submissions before the oldest one loaded", async () => {
    const dashboard = MockAuditorDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockSubmissionWithCodeAndExecutionsResponseDTO()];
    (Composition.submissionReader.listFull as jest.Mock).mockResolvedValue(
      page,
    );

    const { store } = await renderWithProviders(<AuditorSubmissionsPage />, {
      contest,
      auditorDashboard: dashboard,
    });
    const props = (SubmissionsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.submissionReader.listFull).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.submissions),
    );
    expect(store.getState().auditorDashboard.submissions).toContainEqual(
      page[0],
    );
    expect(store.getState().auditorDashboard.hasMore?.submissions).toBe(false);
  });
});
