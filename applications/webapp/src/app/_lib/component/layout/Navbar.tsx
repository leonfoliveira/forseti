import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";

import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { useAppSelector } from "@/app/_lib/store/Store";
import { routes } from "@/config/routes";
import { MemberType } from "@/domain/enumerate/MemberType";
import { PathUtil } from "@/util/PathUtil";

/**
 * Navigation between the contest dashboard pages.
 * Each entry is a link; the one for the current page is marked with aria-current.
 */
export function Navbar() {
  const session = useAppSelector((state) => state.session);
  const slug = useAppSelector((state) => state.contest.slug);
  const contest = useAppSelector((state) => state.contest);
  const { pathname } = useLocation();
  const { t } = useTranslation();

  const tabs = [
    {
      title: <FormattedMessage id="_lib.component.layout.Navbar.leaderboard" />,
      path: routes.CONTEST_LEADERBOARD(slug),
      "data-testid": `tab-leaderboard`,
    },
    {
      title: <FormattedMessage id="_lib.component.layout.Navbar.problems" />,
      path: routes.CONTEST_PROBLEMS(slug),
      "data-testid": `tab-problems`,
    },
    {
      title: <FormattedMessage id="_lib.component.layout.Navbar.submissions" />,
      path: routes.CONTEST_SUBMISSIONS(slug),
      "data-testid": `tab-submissions`,
    },
    {
      title: (
        <FormattedMessage id="_lib.component.layout.Navbar.announcements" />
      ),
      path: routes.CONTEST_ANNOUNCEMENTS(slug),
      "data-testid": `tab-announcements`,
    },
  ];

  if (contest.settings.isClarificationEnabled) {
    tabs.push({
      title: (
        <FormattedMessage id="_lib.component.layout.Navbar.clarifications" />
      ),
      path: routes.CONTEST_CLARIFICATIONS(slug),
      "data-testid": `tab-clarifications`,
    });
  }

  if (
    contest.settings.isPrintRequestEnabled &&
    session &&
    [
      MemberType.ROOT,
      MemberType.ADMIN,
      MemberType.STAFF,
      MemberType.AUDITOR,
      MemberType.CONTESTANT,
      MemberType.UNOFFICIAL_CONTESTANT,
    ].includes(session.member.type)
  ) {
    tabs.push({
      title: (
        <FormattedMessage id="_lib.component.layout.Navbar.printRequests" />
      ),
      path: routes.CONTEST_PRINT_REQUESTS(slug),
      "data-testid": `tab-print-requests`,
    });
  }

  if (
    contest.settings.isBalloonEnabled &&
    session &&
    [
      MemberType.ROOT,
      MemberType.ADMIN,
      MemberType.STAFF,
      MemberType.AUDITOR,
    ].includes(session.member.type)
  ) {
    tabs.push({
      title: <FormattedMessage id="_lib.component.layout.Navbar.balloons" />,
      path: routes.CONTEST_BALLOONS(slug),
      "data-testid": `tab-balloons`,
    });
  }

  if (
    session &&
    [MemberType.ROOT, MemberType.ADMIN].includes(session.member.type)
  ) {
    tabs.push({
      title: <FormattedMessage id="_lib.component.layout.Navbar.settings" />,
      path: routes.CONTEST_SETTINGS(slug),
      "data-testid": `tab-settings`,
    });
  }

  tabs.push({
    title: <FormattedMessage id="_lib.component.layout.Navbar.about" />,
    path: routes.CONTEST_ABOUT(slug),
    "data-testid": `tab-about`,
  });

  return (
    <nav
      aria-label={t("_lib.component.layout.Navbar.label")}
      className="bg-card/95 border-divider supports-backdrop-filter:bg-card/80 sticky top-0 z-30 border-b backdrop-blur"
      data-testid="dashboard-tabs"
    >
      <div className="scrollbar-hide overflow-x-auto overflow-y-hidden">
        <ul className="mx-auto flex h-11 w-full max-w-[1920px] min-w-max items-stretch gap-1 px-2 sm:px-4">
          {tabs.map((item) => {
            const isCurrent = PathUtil.isSamePath(pathname, item.path);
            return (
              <li key={item.path} className="flex">
                <Link
                  to={item.path}
                  aria-current={isCurrent ? "page" : undefined}
                  className={clsx(
                    "focus-visible:ring-ring relative inline-flex items-center px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-inset",
                    "after:bg-primary after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:opacity-0 after:transition-opacity",
                    isCurrent
                      ? "text-primary after:opacity-100"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  data-testid={item["data-testid"]}
                >
                  {item.title}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
