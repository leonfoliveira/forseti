import React, { useEffect } from "react";

import { DisconnectionBanner } from "@/app/_lib/component/feedback/DisconnectionBanner";
import { FreezeBanner } from "@/app/_lib/component/feedback/FreezeBanner";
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
import { ContestWithMembersAndProblemsResponseDTO } from "@/port/dto/response/contest/ContestWithMembersAndProblemsResponseDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { ContestUtil } from "@/util/ContestUtil";
import { Logger } from "@/util/Logger";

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

  useEffect(() => {
    async function fetchDashboardData() {
      Logger.debug("Fetching dashboard data");
      const data = await Composition.dashboardReader.getJudgeDashboard(
        contest.id,
      );
      dispatch(JudgeDashboardSlice.actions.set(data));
      Logger.debug("Successfully fetched dashboard data");
    }

    async function connectBroadcastListeners() {
      Logger.debug("Setting up sse listeners");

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
            CONTEST_UNFROZEN: receiveContestUnfrozen,
          },
          () => setListenerStatus(ListenerStatus.FAILURE),
          () => setListenerStatus(ListenerStatus.CONNECTED),
        );

        Logger.debug("Successfully set up sse listeners");
        setListenerStatus(ListenerStatus.CONNECTED);
      } catch (error) {
        Logger.error("Failed to setup sse listeners:", error);
        setListenerStatus(ListenerStatus.FAILURE);
      }
    }

    async function disconnectBroadcastListeners() {
      Logger.debug("Disconnecting sse listeners");
      try {
        await Composition.judgeDashboardRoomListener.unsubscribe();
        Logger.debug("Successfully disconnected sse listeners");
      } catch (error) {
        Logger.error("Failed to disconnect sse listeners:", error);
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
    Logger.debug("Received leaderboard cell update:", leaderboard);
    dispatch(JudgeDashboardSlice.actions.mergeLeaderboard(leaderboard));
  }

  function receiveFrozenLeaderboardCell(
    leaderboard: LeaderboardCellResponseDTO,
  ) {
    Logger.debug("Received frozen leaderboard cell update:", leaderboard);
    dispatch(JudgeDashboardSlice.actions.mergeFrozenLeaderboard(leaderboard));
  }

  function receiveSubmission(
    submission: SubmissionWithCodeAndExecutionsResponseDTO,
  ) {
    Logger.debug("Received submission:", submission);
    dispatch(JudgeDashboardSlice.actions.mergeSubmission(submission));

    if (submission.status === SubmissionStatus.FAILED) {
      toast.error(
        "_lib.provider.dashboard.JudgeDashboardProvider.newFailedSubmission",
      );
    }
  }

  function receiveAnnouncement(announcement: AnnouncementResponseDTO) {
    Logger.debug("Received announcement:", announcement);
    dispatch(JudgeDashboardSlice.actions.mergeAnnouncement(announcement));

    if (announcement.member.id !== session?.member.id) {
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
    Logger.debug("Received clarification created:", clarification);
    dispatch(JudgeDashboardSlice.actions.mergeClarification(clarification));
    toast.info(
      "_lib.provider.dashboard.JudgeDashboardProvider.newClarification",
    );
  }

  function receiveClarificationAnswered(
    clarification: ClarificationResponseDTO,
  ) {
    Logger.debug("Received clarification answered:", clarification);
    dispatch(JudgeDashboardSlice.actions.mergeClarification(clarification));
  }

  function receiveClarificationPublished(
    clarification: ClarificationResponseDTO,
  ) {
    Logger.debug("Received clarification published:", clarification);
    dispatch(JudgeDashboardSlice.actions.mergeClarification(clarification));
    toast.info(
      "_lib.provider.dashboard.JudgeDashboardProvider.clarificationPublished",
    );
  }

  function receiveContestUpdated(contest: ContestResponseDTO) {
    Logger.debug("Received contest updated:", contest);
    dispatch(JudgeDashboardSlice.actions.setContest(contest));
    dispatch(ContestSlice.actions.set(contest));
  }

  function receiveContestFrozen(
    contest: ContestWithMembersAndProblemsResponseDTO,
  ) {
    Logger.debug("Received contest frozen:", contest);
    dispatch(JudgeDashboardSlice.actions.freeze(contest));
    toast.info("_lib.provider.dashboard.JudgeDashboardProvider.contestFrozen");
  }

  function receiveContestUnfrozen(data: {
    contest: ContestWithMembersAndProblemsResponseDTO;
    leaderboard: LeaderboardResponseDTO;
    submissions: SubmissionWithCodeAndExecutionsResponseDTO[];
  }) {
    Logger.debug("Received contest unfrozen");
    dispatch(JudgeDashboardSlice.actions.unfreeze(data));
    toast.info(
      "_lib.provider.dashboard.JudgeDashboardProvider.contestUnfrozen",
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
      {listenerStatus === ListenerStatus.FAILURE && <DisconnectionBanner />}
      {children}
    </>
  );
}
