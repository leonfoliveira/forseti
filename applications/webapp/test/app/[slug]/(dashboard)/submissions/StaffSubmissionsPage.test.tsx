import { act } from "@testing-library/react";

import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { StaffSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/StaffSubmissionsPage";
import { Composition } from "@/config/composition";
import {
  MockContestResponseDTO,
  MockStaffDashboardResponseDTO,
  MockSubmissionWithCodeResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage",
  () => ({
    SubmissionsPage: jest.fn(),
  }),
);

describe("StaffSubmissionsPage", () => {
  it("passes staff submission and problem data to the shared view", async () => {
    const staffDashboard = MockStaffDashboardResponseDTO();

    await renderWithProviders(<StaffSubmissionsPage />, {
      staffDashboard,
    });

    expect(SubmissionsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        submissions: staffDashboard.submissions,
        problems: staffDashboard.problems,
        canDownloadAny: true,
      }),
      undefined,
    );
  });

  it("loads the submissions before the oldest one loaded", async () => {
    const dashboard = MockStaffDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockSubmissionWithCodeResponseDTO()];
    (Composition.submissionReader.listWithCode as jest.Mock).mockResolvedValue(
      page,
    );

    const { store } = await renderWithProviders(<StaffSubmissionsPage />, {
      contest,
      staffDashboard: dashboard,
    });
    const props = (SubmissionsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.submissionReader.listWithCode).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.submissions),
    );
    expect(store.getState().staffDashboard.submissions).toContainEqual(page[0]);
    expect(store.getState().staffDashboard.hasMore?.submissions).toBe(false);
  });
});
