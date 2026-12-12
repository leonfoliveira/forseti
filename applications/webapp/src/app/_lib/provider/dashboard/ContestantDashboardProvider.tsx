import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { ContestUpdatedBanner } from "@/app/_lib/component/feedback/ContestUpdatedBanner";
import { DisconnectionBanner } from "@/app/_lib/component/feedback/DisconnectionBanner";
import { FreezeBanner } from "@/app/_lib/component/feedback/FreezeBanner";
import { ListenerStatusMarker } from "@/app/_lib/component/feedback/ListenerStatusMarker";
import { PauseBanner } from "@/app/_lib/component/feedback/PauseBanner";
import { ErrorPage } from "@/app/_lib/component/page/ErrorPage";
import { LoadingPage } from "@/app/_lib/component/page/LoadingPage";
import { useDashboardReseter } from "@/app/_lib/hook/useDashboardReseter";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import { I18nEnum } from "@/app/_lib/i18n/i18nEnum";
import { BalloonSlice } from "@/app/_lib/store/slice/BalloonSlice";
import { ContestSlice } from "@/app/_lib/store/slice/ContestSlice";
import { ContestantDashboardSlice } from "@/app/_lib/store/slice/dashboard/ContestantDashboardSlice";
import {
  useAppDispatch,
  useAppSelector,
  useAppStore,
} from "@/app/_lib/store/Store";
import { Composition } from "@/config/composition";
import { ListenerStatus } from "@/domain/enumerate/ListenerStatus";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestUpdatedPayloadDTO } from "@/port/dto/response/contest/ContestUpdatedPayloadDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";
import { ContestUtil } from "@/util/ContestUtil";

/**
 * Provider component for fetching contestant dashboard data and setting up sse listeners.
 * Failures in setting up listeners will not cause the entire provider to fail, but will show a disconnection banner and attempt to reconnect.
 */
export function ContestantDashboardProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = useAppSelector((state) => state.session);
  const contest = useAppSelector((state) => state.contest);
  const state = useLoadableState({ isLoading: true });
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const toast = useToast();
  const dashboardReseter = useDashboardReseter();
  const { t } = useTranslation();

  const [listenerStatus, setListenerStatus] = React.useState<ListenerStatus>(
    ListenerStatus.DISCONNECTED,
  );
  const [updatedSlug, setUpdatedSlug] = React.useState<string | null>(null);

  useEffect(() => {
    async function fetchDashboardData() {
      Composition.logger.debug("Fetching dashboard data");
      const data = await Composition.dashboardReader.getContestantDashboard(
        contest.id,
      );
      dispatch(ContestantDashboardSlice.actions.set(data));
      Composition.logger.debug("Successfully fetched dashboard data");
    }

    async function connectBroadcastListeners() {
      Composition.logger.debug("Setting up sse listeners");

      try {
        await Composition.contestantDashboardRoomListener.subscribe(
          contest.id,
          {
            LEADERBOARD_CELL_UPDATED: receiveLeaderboardCell,
            FROZEN_LEADERBOARD_CELL_UPDATED: receiveFrozenLeaderboardCell,
            SUBMISSION_CREATED: receiveSubmission,
            SUBMISSION_UPDATED: receiveSubmission,
            ANNOUNCEMENT_CREATED: receiveAnnouncement,
            CLARIFICATION_PUBLISHED: receiveClarificationPublished,
            CONTEST_UPDATED: receiveContestUpdated,
            CONTEST_FROZEN: receiveContestFrozen,
            CONTEST_PAUSED: receiveContestPaused,
            CONTEST_RESUMED: receiveContestResumed,
            CONTEST_UNFROZEN: receiveContestUnfrozen,
          },
          () => setListenerStatus(ListenerStatus.FAILURE),
          () => setListenerStatus(ListenerStatus.CONNECTED),
        );
        await Composition.memberPrivateRoomListener.subscribe(
          session!.member.id,
          {
            SUBMISSION_CREATED: receiveMemberSubmissionCreated,
            SUBMISSION_UPDATED: receiveMemberSubmission,
            CLARIFICATION_CREATED: receiveClarificationCreated,
            CLARIFICATION_ANSWERED: receiveClarificationAnswered,
            PRINT_REQUEST_CREATED: receivePrintRequest,
            PRINT_REQUEST_UPDATED: receivePrintRequest,
          },
          () => setListenerStatus(ListenerStatus.FAILURE),
          () => setListenerStatus(ListenerStatus.CONNECTED),
        );

        Composition.logger.debug("Successfully set up sse listeners");
        setListenerStatus(ListenerStatus.CONNECTED);
      } catch (error) {
        Composition.logger.error("Failed to setup sse listeners:", error);
        setListenerStatus(ListenerStatus.FAILURE);
      }
    }

    async function disconnectBroadcastListeners() {
      Composition.logger.debug("Disconnecting sse listeners");
      try {
        await Composition.contestantDashboardRoomListener.unsubscribe();
        await Composition.memberPrivateRoomListener.unsubscribe();
        Composition.logger.debug("Successfully disconnected sse listeners");
      } catch (error) {
        Composition.logger.error("Failed to disconnect sse listeners:", error);
      }
    }

    async function init() {
      state.start();
      try {
        dashboardReseter.reset();
        await fetchDashboardData();
        await connectBroadcastListeners();
        state.finish();
        Composition.logger.debug("Successfully initialized dashboard");
      } catch (error) {
        Composition.logger.error("Failed to initialize dashboard:", error);
        await state.fail(error as Error);
      }
    }

    init();

    return () => {
      disconnectBroadcastListeners();
      setListenerStatus(ListenerStatus.DISCONNECTED);
    };
  }, [session, contest.id]);

  function receiveLeaderboardCell(leaderboard: LeaderboardCellResponseDTO) {
    Composition.logger.debug(
      `Received leaderboard cell update: member ${leaderboard.memberId}, problem ${leaderboard.problemId}`,
    );
    dispatch(ContestantDashboardSlice.actions.mergeLeaderboard(leaderboard));
  }

  function receiveFrozenLeaderboardCell(
    leaderboard: LeaderboardCellResponseDTO,
  ) {
    Composition.logger.debug(
      `Received frozen leaderboard cell update: member ${leaderboard.memberId}, problem ${leaderboard.problemId}`,
    );
    dispatch(ContestantDashboardSlice.actions.mergeLeaderboard(leaderboard));
  }

  function receiveSubmission(submission: SubmissionResponseDTO) {
    Composition.logger.debug(`Received submission: ${submission.id}`);
    dispatch(ContestantDashboardSlice.actions.mergeSubmission(submission));
  }

  function receiveMemberSubmissionCreated(
    submission: SubmissionWithCodeResponseDTO,
  ) {
    Composition.logger.debug(
      `Received member submission created: ${submission.id}`,
    );
    dispatch(
      ContestantDashboardSlice.actions.mergeMemberSubmission(submission),
    );
  }

  function receiveMemberSubmission(submission: SubmissionWithCodeResponseDTO) {
    Composition.logger.debug(`Received member submission: ${submission.id}`);
    // Always merge, so a re-judged submission shows as judging until its new verdict arrives
    dispatch(
      ContestantDashboardSlice.actions.mergeMemberSubmission(submission),
    );
    if (!submission.answer) {
      return;
    }

    // Read from the store, since this listener is registered once and would otherwise see stale props
    const problem = store
      .getState()
      .contestantDashboard.problems?.find(
        (it) => it.id === submission.problemId,
      );
    const letter = problem?.letter ?? "";

    switch (submission.answer) {
      case SubmissionAnswer.ACCEPTED: {
        toast.success(
          "_lib.provider.dashboard.ContestantDashboardProvider.memberSubmissionUpdate",
          {
            letter,
            answer: t(I18nEnum.getSubmissionAnswer(submission.answer)),
          },
        );
        if (problem) {
          dispatch(BalloonSlice.actions.addBalloon({ color: problem.color }));
        }
        break;
      }
      case SubmissionAnswer.WRONG_ANSWER: {
        toast.error(
          "_lib.provider.dashboard.ContestantDashboardProvider.memberSubmissionUpdate",
          {
            letter,
            answer: t(I18nEnum.getSubmissionAnswer(submission.answer)),
          },
        );
        break;
      }
      case SubmissionAnswer.TIME_LIMIT_EXCEEDED:
      case SubmissionAnswer.MEMORY_LIMIT_EXCEEDED: {
        toast.info(
          "_lib.provider.dashboard.ContestantDashboardProvider.memberSubmissionUpdate",
          {
            letter,
            answer: t(I18nEnum.getSubmissionAnswer(submission.answer)),
          },
        );
        break;
      }
      case SubmissionAnswer.RUNTIME_ERROR:
      case SubmissionAnswer.COMPILATION_ERROR: {
        toast.warning(
          "_lib.provider.dashboard.ContestantDashboardProvider.memberSubmissionUpdate",
          {
            letter,
            answer: t(I18nEnum.getSubmissionAnswer(submission.answer)),
          },
        );
        break;
      }
    }
  }

  function receiveAnnouncement(announcement: AnnouncementResponseDTO) {
    Composition.logger.debug(`Received announcement: ${announcement.id}`);
    dispatch(ContestantDashboardSlice.actions.mergeAnnouncement(announcement));

    if (announcement.memberId !== session?.member.id) {
      toast.warning(
        "_lib.provider.dashboard.ContestantDashboardProvider.newAnnouncement",
        {
          text: announcement.text,
        },
      );
    }
  }

  function receiveClarificationCreated(
    clarification: ClarificationResponseDTO,
  ) {
    Composition.logger.debug(
      `Received clarification created: ${clarification.id}`,
    );
    dispatch(
      ContestantDashboardSlice.actions.mergeClarification(clarification),
    );
  }

  function receiveClarificationAnswered(
    clarification: ClarificationResponseDTO,
  ) {
    Composition.logger.debug(
      `Received clarification answered: ${clarification.id}`,
    );
    dispatch(
      ContestantDashboardSlice.actions.mergeClarification(clarification),
    );
    toast.info(
      "_lib.provider.dashboard.ContestantDashboardProvider.clarificationAnswered",
    );
  }

  function receiveClarificationPublished(
    clarification: ClarificationResponseDTO,
  ) {
    Composition.logger.debug(
      `Received clarification published: ${clarification.id}`,
    );
    dispatch(
      ContestantDashboardSlice.actions.mergeClarification(clarification),
    );
    toast.info(
      "_lib.provider.dashboard.ContestantDashboardProvider.clarificationPublished",
    );
  }

  function receiveContestUpdated(payload: ContestUpdatedPayloadDTO) {
    Composition.logger.debug(`Received contest updated: ${payload.slug}`);
    // The member who made the update already has the new contest
    if (payload.memberId === session?.member.id) {
      return;
    }
    setUpdatedSlug(payload.slug);
  }

  function receiveContestFrozen(contest: ContestResponseDTO) {
    Composition.logger.debug(`Received contest frozen: ${contest.id}`);
    dispatch(ContestantDashboardSlice.actions.freeze(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info(
      "_lib.provider.dashboard.ContestantDashboardProvider.contestFrozen",
    );
  }

  function receiveContestUnfrozen(data: {
    contest: ContestResponseDTO;
    leaderboard: LeaderboardResponseDTO;
    submissions: SubmissionResponseDTO[];
  }) {
    Composition.logger.debug("Received contest unfrozen");
    dispatch(ContestantDashboardSlice.actions.unfreeze(data));
    dispatch(ContestSlice.actions.set(data.contest));
    toast.info(
      "_lib.provider.dashboard.ContestantDashboardProvider.contestUnfrozen",
    );
  }

  function receivePrintRequest(printRequest: PrintRequestResponseDTO) {
    Composition.logger.debug(`Received print request: ${printRequest.id}`);
    dispatch(ContestantDashboardSlice.actions.mergePrintRequest(printRequest));
  }

  function receiveContestPaused(contest: ContestResponseDTO) {
    Composition.logger.debug(`Received contest paused: ${contest.id}`);
    dispatch(ContestantDashboardSlice.actions.setContest(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info(
      "_lib.provider.dashboard.ContestantDashboardProvider.contestPaused",
    );
  }

  function receiveContestResumed(contest: ContestResponseDTO) {
    Composition.logger.debug(`Received contest resumed: ${contest.id}`);
    dispatch(ContestantDashboardSlice.actions.setContest(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info(
      "_lib.provider.dashboard.ContestantDashboardProvider.contestResumed",
    );
  }

  if (state.isLoading) {
    return <LoadingPage />;
  }
  if (state.error) {
    return <ErrorPage />;
  }

  return (
    <>
      {ContestUtil.isFrozen(contest) && <FreezeBanner />}
      {ContestUtil.isPaused(contest) && <PauseBanner />}
      {listenerStatus === ListenerStatus.FAILURE && <DisconnectionBanner />}
      {updatedSlug && <ContestUpdatedBanner slug={updatedSlug} />}
      <ListenerStatusMarker status={listenerStatus} />
      {children}
    </>
  );
}
