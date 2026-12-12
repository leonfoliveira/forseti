import React, { useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

import { Footer } from "@/app/_lib/component/layout/Footer";
import { Header } from "@/app/_lib/component/layout/Header";
import { SkipLink } from "@/app/_lib/component/layout/SkipLink";
import { ErrorPage } from "@/app/_lib/component/page/ErrorPage";
import { LoadingPage } from "@/app/_lib/component/page/LoadingPage";
import { useErrorHandlerRoot } from "@/app/_lib/hook/useErrorHandler";
import { useLoadableStateRoot } from "@/app/_lib/hook/useLoadableState";
import { StoreProvider } from "@/app/_lib/store/StoreProvider";
import { Composition } from "@/config/composition";
import { routes } from "@/config/routes";
import { NotFoundException } from "@/domain/exception/NotFoundException";
import { UnauthorizedException } from "@/domain/exception/UnauthorizedException";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { SessionResponseDTO } from "@/port/dto/response/session/SessionResponseDTO";

/**
 * Layout component for contest pages.
 * Fetches session and contest metadata based on the slug parameter.
 * Renders the header, footer, and children components within a store provider.
 */
export function ContestLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const slug = pathname.split("/")[1];
  const errorHandler = useErrorHandlerRoot(slug);
  const initState = useLoadableStateRoot<{
    session: SessionResponseDTO | null;
    contest: ContestResponseDTO;
  }>(errorHandler, { isLoading: true });

  useEffect(() => {
    let hasStaleSession = false;

    /**
     * Fetches the contest, retrying once when it fails as unauthorized. The
     * contest is public, so a 401 means the session cookie points to a session
     * that is invalid or has expired; core clears that cookie in its response,
     * so the retry is sent unauthenticated.
     */
    async function findContest() {
      try {
        return await Composition.contestReader.findBySlug(slug);
      } catch (error) {
        if (error instanceof UnauthorizedException) {
          hasStaleSession = true;
          return await Composition.contestReader.findBySlug(slug);
        }
        throw error;
      }
    }

    async function fetchData() {
      initState.start();

      try {
        const [session, contest] = await Promise.all([
          Composition.sessionReader.getCurrent(),
          findContest(),
        ]);

        initState.finish({ session, contest });

        if (hasStaleSession) {
          navigate(`${routes.CONTEST_SIGN_IN(slug)}?expired=true`, {
            replace: true,
          });
        }
      } catch (error) {
        await initState.fail(error, {
          [UnauthorizedException.errorName]: () => {
            const signInPath = routes.CONTEST_SIGN_IN(slug);
            if (!pathname.startsWith(signInPath)) {
              navigate(signInPath, { replace: true });
            }
          },
          [NotFoundException.errorName]: () =>
            navigate(routes.NOT_FOUND, { replace: true }),
        });
      }
    }

    fetchData();
  }, [slug]);

  if (initState.isLoading) {
    return <LoadingPage />;
  }

  if (initState.error) {
    return <ErrorPage />;
  }

  const sessionContestId = initState.data?.session?.contestId;
  const doesSessionBelongToContest =
    !sessionContestId || sessionContestId === initState.data?.contest?.id;

  return (
    <StoreProvider
      preloadedState={{
        session: doesSessionBelongToContest
          ? initState.data?.session
          : undefined,
        contest: initState.data?.contest,
      }}
    >
      <div className="bg-muted flex min-h-screen flex-col">
        <SkipLink />
        <Header />
        <div className="flex flex-1 flex-col">
          <Outlet />
        </div>
        <Footer />
      </div>
    </StoreProvider>
  );
}
