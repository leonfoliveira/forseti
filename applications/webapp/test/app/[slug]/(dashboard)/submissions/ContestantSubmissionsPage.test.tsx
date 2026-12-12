import { act } from "@testing-library/react";

import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { ContestantSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/ContestantSubmissionsPage";
import { Composition } from "@/config/composition";
import {
  MockContestantDashboardResponseDTO,
  MockContestResponseDTO,
  MockSubmissionResponseDTO,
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

describe("ContestantSubmissionsPage", () => {
  it("passes member submissions and enables submission creation", async () => {
    const contestantDashboard = MockContestantDashboardResponseDTO();

    const { store } = await renderWithProviders(<ContestantSubmissionsPage />, {
      contestantDashboard,
    });

    expect(SubmissionsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        submissions: contestantDashboard.submissions,
        problems: contestantDashboard.problems,
        memberSubmissions: contestantDashboard.memberSubmissions,
        onCreate: expect.any(Function),
        onCreatePrintRequest: expect.any(Function),
      }),
      undefined,
    );

    const onCreate = (SubmissionsPage as jest.Mock).mock.calls[0][0].onCreate;
    const onCreatePrintRequest = (SubmissionsPage as jest.Mock).mock.calls[0][0]
      .onCreatePrintRequest;

    const newSubmission = { id: "new-submission" };
    onCreate(newSubmission);
    expect(store.getState().contestantDashboard.submissions).toContainEqual(
      newSubmission,
    );

    const newPrintRequest = { id: "new-print-request" };
    onCreatePrintRequest(newPrintRequest);
    expect(store.getState().contestantDashboard.printRequests).toContainEqual(
      newPrintRequest,
    );
  });

  it("loads the submissions before the oldest one loaded", async () => {
    const dashboard = MockContestantDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockSubmissionResponseDTO()];
    (Composition.submissionReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<ContestantSubmissionsPage />, {
      contest,
      contestantDashboard: dashboard,
    });
    const props = (SubmissionsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.submissionReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.submissions),
    );
    expect(store.getState().contestantDashboard.submissions).toContainEqual(
      page[0],
    );
    expect(store.getState().contestantDashboard.hasMore?.submissions).toBe(
      false,
    );
  });

  it("loads the memberSubmissions before the oldest one loaded", async () => {
    const dashboard = MockContestantDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockSubmissionWithCodeResponseDTO()];
    (Composition.submissionReader.listMine as jest.Mock).mockResolvedValue(
      page,
    );

    const { store } = await renderWithProviders(<ContestantSubmissionsPage />, {
      contest,
      contestantDashboard: dashboard,
    });
    const props = (SubmissionsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMoreMemberSubmissions());

    expect(Composition.submissionReader.listMine).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.memberSubmissions),
    );
    expect(
      store.getState().contestantDashboard.memberSubmissions,
    ).toContainEqual(page[0]);
    expect(
      store.getState().contestantDashboard.hasMore?.memberSubmissions,
    ).toBe(false);
  });
});
