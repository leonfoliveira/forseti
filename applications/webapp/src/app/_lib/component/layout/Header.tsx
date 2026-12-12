import { LogInIcon, LogOutIcon, SunMoonIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";

import { ContestStatusBadge } from "@/app/_lib/component/display/badge/ContestStatusBadge";
import { CountdownClock } from "@/app/_lib/component/display/CountdownClock";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Button } from "@/app/_lib/component/shadcn/button";
import { Separator } from "@/app/_lib/component/shadcn/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/app/_lib/component/shadcn/tooltip";
import { useContestStatusWatcher } from "@/app/_lib/hook/useContestStatusWatcher";
import { I18nEnum } from "@/app/_lib/i18n/i18nEnum";
import { Theme, useTheme } from "@/app/_lib/provider/ThemeProvider";
import { useAppSelector } from "@/app/_lib/store/Store";
import { Composition } from "@/config/composition";
import { routes } from "@/config/routes";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { PathUtil } from "@/util/PathUtil";

/**
 * Header component displayed at the top of the web application.
 * Includes contest title, status, countdown clock, theme switch, and user authentication options.
 */
export function Header() {
  const contest = useAppSelector((state) => state.contest);
  const session = useAppSelector((state) => state.session);
  const contestStatus = useContestStatusWatcher();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { t } = useTranslation();

  async function handleSignOut() {
    await Composition.sessionWriter.deleteCurrent();
    navigate(routes.CONTEST_SIGN_IN(contest.slug));
  }

  const isAuthorized = !!session;
  const isSignInPage = PathUtil.isSamePath(
    pathname,
    routes.CONTEST_SIGN_IN(contest.slug),
  );
  const memberType = isAuthorized ? (
    <FormattedMessage id={I18nEnum.getMemberType(session.member.type)} />
  ) : (
    ""
  );

  return (
    <header
      className="bg-card border-divider grid grid-cols-1 gap-2 border-b px-3 py-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-4 sm:px-6"
      data-testid="header"
    >
      {/* Mobile layout: Logo and actions in same row */}
      <div className="flex items-center justify-between sm:justify-start">
        <div className="flex min-w-0 items-center gap-3">
          <div className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg border">
            <img
              src={theme === Theme.DARK ? "/icon-dark.png" : "/icon-light.png"}
              alt=""
              width={24}
              height={24}
            />
          </div>
          <div className="flex min-w-0 flex-col items-start justify-center leading-tight">
            <p className="text-muted-foreground truncate text-[0.7rem] font-semibold tracking-[0.14em] uppercase">
              <FormattedMessage id="_lib.component.layout.Header.brand" />
            </p>
            <p
              className="max-w-[60vw] truncate text-sm font-semibold sm:max-w-xs sm:text-base lg:max-w-md"
              data-testid="title"
            >
              {contest.title}
            </p>
          </div>
        </div>

        {/* Mobile actions - only show theme toggle and sign in/out */}
        <div className="flex items-center gap-2 sm:hidden">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                aria-label={t("_lib.component.layout.Header.toggleTheme")}
                variant="outline"
                size="icon"
                onClick={toggleTheme}
                data-testid="theme-toggle"
                className="h-8 w-8"
              >
                <SunMoonIcon size={14} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <FormattedMessage id="_lib.component.layout.Header.toggleTheme" />
            </TooltipContent>
          </Tooltip>
          {isAuthorized && !isSignInPage && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  aria-label={t("_lib.component.layout.Header.signOut")}
                  variant="ghost"
                  size="icon"
                  onClick={handleSignOut}
                  data-testid="sign-out"
                  className="h-8 w-8"
                >
                  <LogOutIcon size={14} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <FormattedMessage id="_lib.component.layout.Header.signOut" />
              </TooltipContent>
            </Tooltip>
          )}
          {!isAuthorized && !isSignInPage && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  aria-label={t("_lib.component.layout.Header.signIn")}
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(routes.CONTEST_SIGN_IN(contest.slug))}
                  data-testid="sign-in"
                  className="h-8 px-2"
                >
                  <LogInIcon size={14} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <FormattedMessage id="_lib.component.layout.Header.signIn" />
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>

      {/* Contest status - center on mobile, middle column on desktop */}
      <div className="flex items-center justify-center sm:col-start-2">
        <div className="flex items-center justify-center gap-3">
          <ContestStatusBadge status={contestStatus} data-testid="status" />
          {(contestStatus === ContestStatus.NOT_STARTED ||
            contestStatus === ContestStatus.IN_PROGRESS) && (
            <CountdownClock
              className="font-mono text-sm font-semibold tabular-nums"
              label={
                contestStatus === ContestStatus.NOT_STARTED
                  ? t("_lib.component.layout.Header.countdownToStart")
                  : t("_lib.component.layout.Header.countdownToEnd")
              }
              to={
                new Date(
                  contestStatus === ContestStatus.NOT_STARTED
                    ? contest.startAt
                    : contest.endAt,
                )
              }
              data-testid="countdown-clock"
            />
          )}
        </div>
      </div>

      {/* Desktop actions - hidden on mobile */}
      <div className="hidden items-center justify-end gap-3 sm:col-start-3 sm:flex">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label={t("_lib.component.layout.Header.toggleTheme")}
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              data-testid="theme-toggle"
            >
              <SunMoonIcon size={16} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <FormattedMessage id="_lib.component.layout.Header.toggleTheme" />
          </TooltipContent>
        </Tooltip>
        {isAuthorized && !isSignInPage && (
          <>
            <Separator orientation="vertical" className="h-6!" />
            <div className="leading-tight">
              <p
                className="text-end text-sm font-medium"
                data-testid="member-name"
              >
                {session.member.name}
              </p>
              <p
                className="text-muted-foreground text-end text-[0.7rem] font-semibold tracking-wide uppercase"
                data-testid="member-type"
              >
                {memberType}
              </p>
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  aria-label={t("_lib.component.layout.Header.signOut")}
                  variant="ghost"
                  size="icon"
                  onClick={handleSignOut}
                  data-testid="sign-out"
                >
                  <LogOutIcon size={16} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <FormattedMessage id="_lib.component.layout.Header.signOut" />
              </TooltipContent>
            </Tooltip>
          </>
        )}
        {!isAuthorized && !isSignInPage && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                aria-label={t("_lib.component.layout.Header.signIn")}
                variant="outline"
                size="sm"
                onClick={() => navigate(routes.CONTEST_SIGN_IN(contest.slug))}
                data-testid="sign-in"
              >
                <LogInIcon size={16} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <FormattedMessage id="_lib.component.layout.Header.signIn" />
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Mobile user info bar - only show when authorized */}
      {isAuthorized && !isSignInPage && (
        <div className="border-divider flex items-center justify-center border-t pt-2 text-center sm:hidden">
          <p className="text-sm font-medium" data-testid="member-name">
            {session.member.name}
          </p>
          <Separator orientation="vertical" className="mx-2" />
          <p
            className="text-muted-foreground text-[0.7rem] font-semibold tracking-wide uppercase"
            data-testid="member-type"
          >
            {memberType}
          </p>
        </div>
      )}
    </header>
  );
}
