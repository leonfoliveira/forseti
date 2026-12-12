import { RefreshCwIcon, TriangleAlertIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Button } from "@/app/_lib/component/shadcn/button";
import { useAppSelector } from "@/app/_lib/store/Store";
import { routes } from "@/config/routes";

type Props = {
  /**
   * The contest's slug after the update, which may differ from the current one.
   */
  slug: string;
};

/**
 * Tells the member the contest was updated and offers to reload it.
 * When the slug changed, the reload moves to the same page under the new slug, since the old one no longer exists.
 */
export function ContestUpdatedBanner({ slug }: Props) {
  const contest = useAppSelector((state) => state.contest);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  function reload() {
    if (slug === contest.slug) {
      navigate(0);
      return;
    }
    // Keep the page the member is on: /<old-slug>/leaderboard -> /<new-slug>/leaderboard
    const subPath = pathname.split("/").slice(2).join("/");
    const contestPath = routes.CONTEST(slug);
    navigate(subPath ? `${contestPath}/${subPath}` : contestPath, {
      replace: true,
    });
  }

  return (
    <div
      className="bg-warning-banner text-foreground dark:text-background flex items-center justify-center gap-2 px-3 py-1 text-center text-sm font-medium [&_svg]:shrink-0"
      role="status"
      data-testid="contest-updated-banner"
    >
      <TriangleAlertIcon size={16} />
      <FormattedMessage id="_lib.component.feedback.ContestUpdatedBanner.message" />
      <Button
        size="xs"
        variant="secondary"
        onClick={reload}
        data-testid="contest-updated-reload"
      >
        <RefreshCwIcon />
        <FormattedMessage id="_lib.component.feedback.ContestUpdatedBanner.reload" />
      </Button>
    </div>
  );
}
