import { useLocation, useNavigate } from "react-router-dom";

import { useToast } from "@/app/_lib/hook/useToast";
import { useAppSelector } from "@/app/_lib/store/Store";
import { Composition } from "@/config/composition";
import { routes } from "@/config/routes";
import { ConflictException } from "@/domain/exception/ConflictException";
import { ForbiddenException } from "@/domain/exception/ForbiddenException";
import { ServiceUnavailableException } from "@/domain/exception/ServiceUnavailableException";
import { UnauthorizedException } from "@/domain/exception/UnauthorizedException";

/**
 * Custom hook to handle errors with predefined and custom handlers.
 */
export function useErrorHandler() {
  const contest = useAppSelector((state) => state.contest);
  return useErrorHandlerRoot(contest.slug);
}

export function useErrorHandlerRoot(slug: string) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();

  async function handleUnauthorized() {
    navigate(`${routes.CONTEST_SIGN_IN(slug)}?expired=true`);
  }

  async function handle(
    error: Error,
    customHandlers: Record<
      string,
      (error: Error) => unknown | Promise<unknown>
    > = {},
  ) {
    Composition.logger.error("Handling error:", error);
    const currentPath = pathname;

    const handlers: Record<
      string,
      (error: Error) => unknown | Promise<unknown>
    > = {
      [UnauthorizedException.errorName]: handleUnauthorized,
      [ForbiddenException.errorName]: () =>
        navigate(`${routes.FORBIDDEN}?from=${encodeURIComponent(currentPath)}`),
      // Someone else changed the entity since it was loaded (optimistic locking).
      [ConflictException.errorName]: () =>
        toast.error("_lib.hook.useErrorHandler.conflict"),
      [ServiceUnavailableException.errorName]: () =>
        navigate(
          `${routes.SERVICE_UNAVAILABLE}?from=${encodeURIComponent(currentPath)}`,
        ),
      default: () =>
        navigate(
          `${routes.INTERNAL_SERVER_ERROR}?from=${encodeURIComponent(currentPath)}`,
        ),
      ...customHandlers,
    };

    const _error = error instanceof Error ? error : new Error(String(error));
    const handler = handlers[_error.name] || handlers["default"];
    if (handler !== undefined) {
      await handler(_error);
    }
  }

  return { handle };
}
