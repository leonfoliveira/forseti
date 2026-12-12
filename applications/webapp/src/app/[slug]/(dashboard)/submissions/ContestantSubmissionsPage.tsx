import { useLoadMore } from "@/app/_lib/hook/useLoadMore";
import { ContestantDashboardSlice } from "@/app/_lib/store/slice/dashboard/ContestantDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { Composition } from "@/config/composition";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";

export function ContestantSubmissionsPage() {
  const members = useAppSelector((state) => state.contestantDashboard.members);
  const submissions = useAppSelector(
    (state) => state.contestantDashboard.submissions,
  );
  const memberSubmissions = useAppSelector(
    (state) => state.contestantDashboard.memberSubmissions,
  );
  const problems = useAppSelector(
    (state) => state.contestantDashboard.problems,
  );
  const dispatch = useAppDispatch();

  const hasMore = useAppSelector(
    (state) => state.contestantDashboard.hasMore?.submissions,
  );
  const loadMore = useLoadMore(
    submissions,
    (contestId, before) => Composition.submissionReader.list(contestId, before),
    (items) =>
      dispatch(
        ContestantDashboardSlice.actions.appendPage({
          list: "submissions",
          items,
        }),
      ),
  );
  const memberSubmissionsHasMore = useAppSelector(
    (state) => state.contestantDashboard.hasMore?.memberSubmissions,
  );
  const loadMoreMemberSubmissions = useLoadMore(
    memberSubmissions,
    (contestId, before) =>
      Composition.submissionReader.listMine(contestId, before),
    (items) =>
      dispatch(
        ContestantDashboardSlice.actions.appendPage({
          list: "memberSubmissions",
          items,
        }),
      ),
  );

  return (
    <SubmissionsPage
      hasMore={hasMore}
      onLoadMore={loadMore}
      memberSubmissionsHasMore={memberSubmissionsHasMore}
      onLoadMoreMemberSubmissions={loadMoreMemberSubmissions}
      members={members}
      submissions={submissions}
      memberSubmissions={memberSubmissions}
      problems={problems}
      onCreate={(submission: SubmissionWithCodeResponseDTO) => {
        dispatch(ContestantDashboardSlice.actions.mergeSubmission(submission));
      }}
      onCreatePrintRequest={(printRequest: PrintRequestResponseDTO) => {
        dispatch(
          ContestantDashboardSlice.actions.mergePrintRequest(printRequest),
        );
      }}
    />
  );
}
