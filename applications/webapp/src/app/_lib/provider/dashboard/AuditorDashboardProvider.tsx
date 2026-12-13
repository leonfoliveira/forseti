import React, { useEffect } from "react";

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
import { ContestSlice } from "@/app/_lib/store/slice/ContestSlice";
import { AuditorDashboardSlice } from "@/app/_lib/store/slice/dashboard/AuditorDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { Composition } from "@/config/composition";
import { ListenerStatus } from "@/domain/enumerate/ListenerStatus";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestUpdatedPayloadDTO } from "@/port/dto/response/contest/ContestUpdatedPayloadDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { ContestUtil } from "@/util/ContestUtil";

/**
 * Provider component for fetching auditor dashboard data and setting up sse listeners.
 * Failures in setting up listeners will not cause the entire provider to fail, but will show a disconnection banner and attempt to reconnect.
 */
export function AuditorDashboardProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = useAppSelector((state) => state.session);
  const contest = useAppSelector((state) => state.contest);
  const state = useLoadableState({ isLoading: true });
  const dispatch = useAppDispatch();
  const toast = useToast();
  const dashboardReseter = useDashboardReseter();

  const [listenerStatus, setListenerStatus] = React.useState<ListenerStatus>(
    ListenerStatus.DISCONNECTED,
  );
  const [updatedSlug, setUpdatedSlug] = React.useState<string | null>(null);

  useEffect(() => {
    async function fetchDashboardData() {
      Composition.logger.debug("Fetching dashboard data");
      const data = await Composition.dashboardReader.getAuditorDashboard(
        contest.id,
      );
      dispatch(AuditorDashboardSlice.actions.set(data));
      Composition.logger.debug("Successfully fetched dashboard data");
    }

    async function connectBroadcastListeners() {
      Composition.logger.debug("Setting up sse listeners");

      try {
        await Composition.auditorDashboardRoomListener.subscribe(
          contest.id,
          {
            LEADERBOARD_CELL_UPDATED: receiveLeaderboardCell,
            FROZEN_LEADERBOARD_CELL_UPDATED: receiveFrozenLeaderboardCell,
            SUBMISSION_CREATED: receiveSubmission,
            SUBMISSION_UPDATED: receiveSubmission,
            ANNOUNCEMENT_CREATED: receiveAnnouncement,
            CLARIFICATION_CREATED: receiveClarificationCreated,
            CLARIFICATION_ANSWERED: receiveClarificationAnswered,
            CLARIFICATION_PUBLISHED: receiveClarificationPublished,
            CONTEST_UPDATED: receiveContestUpdated,
            CONTEST_FROZEN: receiveContestFrozen,
            CONTEST_PAUSED: receiveContestPaused,
            CONTEST_RESUMED: receiveContestResumed,
            CONTEST_UNFROZEN: receiveContestUnfrozen,
            PRINT_REQUEST_CREATED: receivePrintRequest,
            PRINT_REQUEST_UPDATED: receivePrintRequest,
            BALLOON_CREATED: receiveBalloon,
            BALLOON_UPDATED: receiveBalloon,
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
        await Composition.auditorDashboardRoomListener.unsubscribe();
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
      } catch (error) {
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
    dispatch(AuditorDashboardSlice.actions.mergeLeaderboard(leaderboard));
  }

  function receiveFrozenLeaderboardCell(
    leaderboard: LeaderboardCellResponseDTO,
  ) {
    Composition.logger.debug(
      `Received frozen leaderboard cell update: member ${leaderboard.memberId}, problem ${leaderboard.problemId}`,
    );
    dispatch(AuditorDashboardSlice.actions.mergeFrozenLeaderboard(leaderboard));
  }

  function receiveSubmission(
    submission: SubmissionWithCodeAndExecutionsResponseDTO,
  ) {
    Composition.logger.debug(`Received submission: ${submission.id}`);
    dispatch(AuditorDashboardSlice.actions.mergeSubmission(submission));

    if (submission.status === SubmissionStatus.FAILED) {
      toast.error(
        "_lib.provider.dashboard.AuditorDashboardProvider.newFailedSubmission",
      );
    }
  }

  function receiveAnnouncement(announcement: AnnouncementResponseDTO) {
    Composition.logger.debug(`Received announcement: ${announcement.id}`);
    dispatch(AuditorDashboardSlice.actions.mergeAnnouncement(announcement));

    if (announcement.memberId !== session?.member.id) {
      toast.warning(
        "_lib.provider.dashboard.AuditorDashboardProvider.newAnnouncement",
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
    dispatch(AuditorDashboardSlice.actions.mergeClarification(clarification));
    toast.info(
      "_lib.provider.dashboard.AuditorDashboardProvider.newClarification",
    );
  }

  function receiveClarificationAnswered(
    clarification: ClarificationResponseDTO,
  ) {
    Composition.logger.debug(
      `Received clarification answered: ${clarification.id}`,
    );
    dispatch(AuditorDashboardSlice.actions.mergeClarification(clarification));
  }

  function receiveClarificationPublished(
    clarification: ClarificationResponseDTO,
  ) {
    Composition.logger.debug(
      `Received clarification published: ${clarification.id}`,
    );
    dispatch(AuditorDashboardSlice.actions.mergeClarification(clarification));
    toast.info(
      "_lib.provider.dashboard.AuditorDashboardProvider.clarificationPublished",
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
    dispatch(AuditorDashboardSlice.actions.freeze(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info(
      "_lib.provider.dashboard.AuditorDashboardProvider.contestFrozen",
    );
  }

  function receiveContestUnfrozen(data: {
    contest: ContestResponseDTO;
    leaderboard: LeaderboardResponseDTO;
    submissions: SubmissionWithCodeAndExecutionsResponseDTO[];
  }) {
    Composition.logger.debug("Received contest unfrozen");
    dispatch(AuditorDashboardSlice.actions.unfreeze(data));
    dispatch(ContestSlice.actions.set(data.contest));
    toast.info(
      "_lib.provider.dashboard.AuditorDashboardProvider.contestUnfrozen",
    );
  }

  function receivePrintRequest(printRequest: PrintRequestResponseDTO) {
    Composition.logger.debug(`Received print request: ${printRequest.id}`);
    dispatch(AuditorDashboardSlice.actions.mergePrintRequest(printRequest));
  }

  function receiveBalloon(balloon: BalloonResponseDTO) {
    Composition.logger.debug(`Received balloon: ${balloon.id}`);
    dispatch(AuditorDashboardSlice.actions.mergeBalloon(balloon));
  }

  function receiveContestPaused(contest: ContestResponseDTO) {
    Composition.logger.debug(`Received contest paused: ${contest.id}`);
    dispatch(AuditorDashboardSlice.actions.setContest(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info(
      "_lib.provider.dashboard.AuditorDashboardProvider.contestPaused",
    );
  }

  function receiveContestResumed(contest: ContestResponseDTO) {
    Composition.logger.debug(`Received contest resumed: ${contest.id}`);
    dispatch(AuditorDashboardSlice.actions.setContest(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info(
      "_lib.provider.dashboard.AuditorDashboardProvider.contestResumed",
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
