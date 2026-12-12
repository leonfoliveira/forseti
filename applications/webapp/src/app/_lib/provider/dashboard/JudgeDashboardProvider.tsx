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
import { JudgeDashboardSlice } from "@/app/_lib/store/slice/dashboard/JudgeDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { Composition } from "@/config/composition";
import { ListenerStatus } from "@/domain/enumerate/ListenerStatus";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestUpdatedPayloadDTO } from "@/port/dto/response/contest/ContestUpdatedPayloadDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { ContestUtil } from "@/util/ContestUtil";

/**
 * Provider component for fetching judge dashboard data and setting up sse listeners.
 * Failures in setting up listeners will not cause the entire provider to fail, but will show a disconnection banner and attempt to reconnect.
 */
export function JudgeDashboardProvider({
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
      const data = await Composition.dashboardReader.getJudgeDashboard(
        contest.id,
      );
      dispatch(JudgeDashboardSlice.actions.set(data));
      Composition.logger.debug("Successfully fetched dashboard data");
    }

    async function connectBroadcastListeners() {
      Composition.logger.debug("Setting up sse listeners");

      try {
        await Composition.judgeDashboardRoomListener.subscribe(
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
        await Composition.judgeDashboardRoomListener.unsubscribe();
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
    dispatch(JudgeDashboardSlice.actions.mergeLeaderboard(leaderboard));
  }

  function receiveFrozenLeaderboardCell(
    leaderboard: LeaderboardCellResponseDTO,
  ) {
    Composition.logger.debug(
      `Received frozen leaderboard cell update: member ${leaderboard.memberId}, problem ${leaderboard.problemId}`,
    );
    dispatch(JudgeDashboardSlice.actions.mergeFrozenLeaderboard(leaderboard));
  }

  function receiveSubmission(
    submission: SubmissionWithCodeAndExecutionsResponseDTO,
  ) {
    Composition.logger.debug(`Received submission: ${submission.id}`);
    dispatch(JudgeDashboardSlice.actions.mergeSubmission(submission));

    if (submission.status === SubmissionStatus.FAILED) {
      toast.error(
        "_lib.provider.dashboard.JudgeDashboardProvider.newFailedSubmission",
      );
    }
  }

  function receiveAnnouncement(announcement: AnnouncementResponseDTO) {
    Composition.logger.debug(`Received announcement: ${announcement.id}`);
    dispatch(JudgeDashboardSlice.actions.mergeAnnouncement(announcement));

    if (announcement.memberId !== session?.member.id) {
      toast.warning(
        "_lib.provider.dashboard.JudgeDashboardProvider.newAnnouncement",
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
    dispatch(JudgeDashboardSlice.actions.mergeClarification(clarification));
    toast.info(
      "_lib.provider.dashboard.JudgeDashboardProvider.newClarification",
    );
  }

  function receiveClarificationAnswered(
    clarification: ClarificationResponseDTO,
  ) {
    Composition.logger.debug(
      `Received clarification answered: ${clarification.id}`,
    );
    dispatch(JudgeDashboardSlice.actions.mergeClarification(clarification));
  }

  function receiveClarificationPublished(
    clarification: ClarificationResponseDTO,
  ) {
    Composition.logger.debug(
      `Received clarification published: ${clarification.id}`,
    );
    dispatch(JudgeDashboardSlice.actions.mergeClarification(clarification));
    toast.info(
      "_lib.provider.dashboard.JudgeDashboardProvider.clarificationPublished",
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
    dispatch(JudgeDashboardSlice.actions.freeze(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info("_lib.provider.dashboard.JudgeDashboardProvider.contestFrozen");
  }

  function receiveContestUnfrozen(data: {
    contest: ContestResponseDTO;
    leaderboard: LeaderboardResponseDTO;
    submissions: SubmissionWithCodeAndExecutionsResponseDTO[];
  }) {
    Composition.logger.debug("Received contest unfrozen");
    dispatch(JudgeDashboardSlice.actions.unfreeze(data));
    dispatch(ContestSlice.actions.set(data.contest));
    toast.info(
      "_lib.provider.dashboard.JudgeDashboardProvider.contestUnfrozen",
    );
  }

  function receiveContestPaused(contest: ContestResponseDTO) {
    Composition.logger.debug(`Received contest paused: ${contest.id}`);
    dispatch(JudgeDashboardSlice.actions.setContest(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info("_lib.provider.dashboard.JudgeDashboardProvider.contestPaused");
  }

  function receiveContestResumed(contest: ContestResponseDTO) {
    Composition.logger.debug(`Received contest resumed: ${contest.id}`);
    dispatch(JudgeDashboardSlice.actions.setContest(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info("_lib.provider.dashboard.JudgeDashboardProvider.contestResumed");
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
