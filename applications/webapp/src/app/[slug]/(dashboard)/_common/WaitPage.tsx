import { ClockAlertIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { DisconnectionBanner } from "@/app/_lib/component/feedback/DisconnectionBanner";
import { ListenerStatusMarker } from "@/app/_lib/component/feedback/ListenerStatusMarker";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Page } from "@/app/_lib/component/page/Page";
import { ContestSlice } from "@/app/_lib/store/slice/ContestSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { Composition } from "@/config/composition";
import { routes } from "@/config/routes";
import { ListenerStatus } from "@/domain/enumerate/ListenerStatus";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ServerClock } from "@/util/ServerClock";

/**
 * A page displayed when the contest has not started yet.
 * Listens to the contest waiting room, so a force start or a new start time takes effect without a reload, and
 * reloads the page once the contest starts.
 */
export function WaitPage() {
  const contestId = useAppSelector((state) => state.contest.id);
  const contestSlug = useAppSelector((state) => state.contest.slug);
  const contestStartAt = useAppSelector((state) => state.contest.startAt);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [listenerStatus, setListenerStatus] = useState<ListenerStatus>(
    ListenerStatus.DISCONNECTED,
  );

  useEffect(() => {
    // The server clock, so a wrong local clock does not enter the contest before core lets it
    const startAt = new Date(contestStartAt);
    const timeout = startAt.getTime() - ServerClock.now();

    const MAX_TIMEOUT = 2147483647;

    if (timeout > 0) {
      if (timeout <= MAX_TIMEOUT) {
        const timer = setTimeout(() => {
          Composition.logger.debug("Contest started. Reloading page...");
          navigate(0);
        }, timeout);

        return () => clearTimeout(timer);
      }
    } else {
      Composition.logger.debug("Contest already started. Reloading page...");
      navigate(0);
    }
  }, [contestStartAt]);

  useEffect(() => {
    function receiveContest(contest: ContestResponseDTO) {
      Composition.logger.debug(`Received contest: ${contest.id}`);
      // The old slug no longer exists, so move to the new one, which loads the contest again
      if (contest.slug !== contestSlug) {
        navigate(routes.CONTEST(contest.slug), { replace: true });
        return;
      }
      // A start time in the past makes the effect above reload the page
      dispatch(ContestSlice.actions.set(contest));
    }

    async function connect() {
      Composition.logger.debug("Setting up sse listeners");
      try {
        await Composition.contestWaitingRoomListener.subscribe(
          contestId,
          {
            CONTEST_UPDATED: receiveContest,
            CONTEST_FORCE_STARTED: receiveContest,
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

    async function disconnect() {
      Composition.logger.debug("Disconnecting sse listeners");
      try {
        await Composition.contestWaitingRoomListener.unsubscribe();
        Composition.logger.debug("Successfully disconnected sse listeners");
      } catch (error) {
        Composition.logger.error("Failed to disconnect sse listeners:", error);
      }
    }

    connect();

    return () => {
      disconnect();
      setListenerStatus(ListenerStatus.DISCONNECTED);
    };
  }, [contestId, contestSlug]);

  return (
    <Page
      title="[slug].(dashboard)._common.WaitPage.pageTitle"
      description="[slug].(dashboard)._common.WaitPage.pageDescription"
    >
      {listenerStatus === ListenerStatus.FAILURE && <DisconnectionBanner />}
      <ListenerStatusMarker status={listenerStatus} />
      <div
        className="flex flex-1 items-center justify-center"
        data-testid="wait-page"
      >
        <div className="flex flex-col items-center gap-2 p-6 text-center">
          <div className="bg-card mb-4 flex size-20 items-center justify-center rounded-2xl border shadow-xs">
            <ClockAlertIcon
              size={40}
              strokeWidth={1.5}
              className="text-primary"
            />
          </div>
          <h1 className="text-lg font-semibold">
            <FormattedMessage id="[slug].(dashboard)._common.WaitPage.text1" />
          </h1>
          <p className="text-muted-foreground text-sm">
            <FormattedMessage id="[slug].(dashboard)._common.WaitPage.text2" />
          </p>
        </div>
      </div>
    </Page>
  );
}
