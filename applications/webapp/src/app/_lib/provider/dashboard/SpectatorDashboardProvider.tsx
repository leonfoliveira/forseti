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
import { SpectatorDashboardSlice } from "@/app/_lib/store/slice/dashboard/SpectatorDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { Composition } from "@/config/composition";
import { ListenerStatus } from "@/domain/enumerate/ListenerStatus";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestUpdatedPayloadDTO } from "@/port/dto/response/contest/ContestUpdatedPayloadDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";
import { ContestUtil } from "@/util/ContestUtil";

/**
 * Provider component for fetching spectator dashboard data and setting up sse listeners.
 * Failures in setting up listeners will not cause the entire provider to fail, but will show a disconnection banner and attempt to reconnect.
 */
export function SpectatorDashboardProvider({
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
      const data = await Composition.dashboardReader.getSpectatorDashboard(
        contest.id,
      );
      dispatch(SpectatorDashboardSlice.actions.set(data));
      Composition.logger.debug("Successfully fetched dashboard data");
    }

    async function connectBroadcastListeners() {
      Composition.logger.debug("Setting up sse listeners");

      try {
        await Composition.spectatorDashboardRoomListener.subscribe(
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
        await Composition.spectatorDashboardRoomListener.unsubscribe();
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
    dispatch(SpectatorDashboardSlice.actions.mergeLeaderboard(leaderboard));
  }

  function receiveFrozenLeaderboardCell(
    leaderboard: LeaderboardCellResponseDTO,
  ) {
    Composition.logger.debug(
      `Received frozen leaderboard cell update: member ${leaderboard.memberId}, problem ${leaderboard.problemId}`,
    );
    dispatch(SpectatorDashboardSlice.actions.mergeLeaderboard(leaderboard));
  }

  function receiveSubmission(submission: SubmissionResponseDTO) {
    Composition.logger.debug(`Received submission: ${submission.id}`);
    dispatch(SpectatorDashboardSlice.actions.mergeSubmission(submission));
  }

  function receiveAnnouncement(announcement: AnnouncementResponseDTO) {
    Composition.logger.debug(`Received announcement: ${announcement.id}`);
    dispatch(SpectatorDashboardSlice.actions.mergeAnnouncement(announcement));

    if (announcement.memberId !== session?.member.id) {
      toast.warning(
        "_lib.provider.dashboard.SpectatorDashboardProvider.newAnnouncement",
        {
          text: announcement.text,
        },
      );
    }
  }

  function receiveClarificationPublished(
    clarification: ClarificationResponseDTO,
  ) {
    Composition.logger.debug(
      `Received clarification published: ${clarification.id}`,
    );
    dispatch(SpectatorDashboardSlice.actions.mergeClarification(clarification));
    toast.info(
      "_lib.provider.dashboard.SpectatorDashboardProvider.clarificationPublished",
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
    dispatch(SpectatorDashboardSlice.actions.freeze(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info(
      "_lib.provider.dashboard.SpectatorDashboardProvider.contestFrozen",
    );
  }

  function receiveContestUnfrozen(data: {
    contest: ContestResponseDTO;
    leaderboard: LeaderboardResponseDTO;
    submissions: SubmissionResponseDTO[];
  }) {
    Composition.logger.debug("Received contest unfrozen");
    dispatch(SpectatorDashboardSlice.actions.unfreeze(data));
    dispatch(ContestSlice.actions.set(data.contest));
    toast.info(
      "_lib.provider.dashboard.SpectatorDashboardProvider.contestUnfrozen",
    );
  }

  function receiveContestPaused(contest: ContestResponseDTO) {
    Composition.logger.debug(`Received contest paused: ${contest.id}`);
    dispatch(SpectatorDashboardSlice.actions.setContest(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info(
      "_lib.provider.dashboard.SpectatorDashboardProvider.contestPaused",
    );
  }

  function receiveContestResumed(contest: ContestResponseDTO) {
    Composition.logger.debug(`Received contest resumed: ${contest.id}`);
    dispatch(SpectatorDashboardSlice.actions.setContest(contest));
    dispatch(ContestSlice.actions.set(contest));
    toast.info(
      "_lib.provider.dashboard.SpectatorDashboardProvider.contestResumed",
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
