import type { ParseKeys } from "i18next";
import { CheckIcon, XIcon } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

import { FormattedDateTime } from "@/app/_lib/component/i18n/FormattedDateTime";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Page } from "@/app/_lib/component/page/Page";
import { Badge } from "@/app/_lib/component/shadcn/badge";
import { Card, CardContent } from "@/app/_lib/component/shadcn/card";
import { Separator } from "@/app/_lib/component/shadcn/separator";
import { I18nEnum } from "@/app/_lib/i18n/i18nEnum";
import { useAppSelector } from "@/app/_lib/store/Store";
import { env } from "@/config/env";
import { routes } from "@/config/routes";
import { AutoJudgeMode } from "@/domain/enumerate/AutoJudgeMode";

const AUTO_JUDGE_MODE_LABELS: Record<AutoJudgeMode, ParseKeys> = {
  [AutoJudgeMode.ENABLED]: "[slug].(dashboard).about.labelIsAutoJudgeEnabled",
  [AutoJudgeMode.RECOMMEND_AC_WA]:
    "[slug].(dashboard).about.labelIsAutoJudgeRecommendAcWa",
  [AutoJudgeMode.RECOMMEND_ALL]:
    "[slug].(dashboard).about.labelIsAutoJudgeRecommendAll",
  [AutoJudgeMode.DISABLED]: "[slug].(dashboard).about.labelIsAutoJudgeDisabled",
};

/**
 * Page displaying information about the contest.
 */
export default function DashboardAboutPage() {
  const contest = useAppSelector((state) => state.contest);
  const contestUrl = new URL(
    routes.CONTEST(contest.slug),
    env.webappUrl,
  ).toString();

  function getSettingItem(
    isEnabled: boolean,
    enabledLabel: ParseKeys,
    disabledLabel: ParseKeys,
    dataTestId: string,
  ) {
    return (
      <li className="bg-muted/40 flex items-center gap-3 rounded-md border px-3 py-2">
        <span className="bg-card inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border">
          {isEnabled ? (
            <CheckIcon
              className="stroke-success h-4 w-4"
              data-testid={`${dataTestId}-enabled`}
            />
          ) : (
            <XIcon
              className="stroke-destructive h-4 w-4"
              data-testid={`${dataTestId}-disabled`}
            />
          )}
        </span>
        <span>
          <FormattedMessage id={isEnabled ? enabledLabel : disabledLabel} />
        </span>
      </li>
    );
  }

  return (
    <Page
      title="[slug].(dashboard).about.pageTitle"
      description="[slug].(dashboard).about.pageDescription"
    >
      <div className="mx-auto w-full max-w-4xl" data-testid="about">
        <Card>
          <CardContent>
            <h1
              className="text-center text-2xl font-semibold tracking-tight"
              data-testid="title"
            >
              {contest.title}
            </h1>
            <Separator className="my-5" />
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4 text-center">
                <section>
                  <p className="text-muted-foreground mb-1.5 text-xs font-semibold tracking-wide uppercase">
                    <FormattedMessage id="[slug].(dashboard).about.labelStartAt" />
                  </p>
                  <p className="font-medium" data-testid="start-at">
                    <FormattedDateTime timestamp={contest.startAt} />
                  </p>
                </section>
                <section>
                  <p className="text-muted-foreground mb-1.5 text-xs font-semibold tracking-wide uppercase">
                    <FormattedMessage id="[slug].(dashboard).about.labelEndAt" />
                  </p>
                  <p className="font-medium" data-testid="end-at">
                    <FormattedDateTime timestamp={contest.endAt} />
                  </p>
                </section>
              </div>

              <div className="mt-4 text-center">
                <section>
                  <p className="text-muted-foreground mb-1.5 text-xs font-semibold tracking-wide uppercase">
                    <FormattedMessage id="[slug].(dashboard).about.labelLanguages" />
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <div className="flex flex-wrap gap-2">
                      {contest.languages.map((lang) => (
                        <Badge
                          key={lang}
                          className="bg-muted text-foreground border-border px-2.5 py-1 text-sm"
                          data-testid={`language-${lang}`}
                        >
                          <FormattedMessage
                            id={I18nEnum.getSubmissionLanguage(lang)}
                          />
                        </Badge>
                      ))}
                    </div>
                  </div>
                </section>
              </div>
              <div className="mt-4">
                <section>
                  <ul className="grid gap-2 text-sm sm:grid-cols-2">
                    {getSettingItem(
                      contest.settings.autoJudgeMode !== AutoJudgeMode.DISABLED,
                      AUTO_JUDGE_MODE_LABELS[contest.settings.autoJudgeMode],
                      "[slug].(dashboard).about.labelIsAutoJudgeDisabled",
                      "auto-judge",
                    )}
                    {getSettingItem(
                      contest.settings.isClarificationEnabled,
                      "[slug].(dashboard).about.labelIsClarificationEnabled",
                      "[slug].(dashboard).about.labelIsClarificationDisabled",
                      "clarification",
                    )}
                    {getSettingItem(
                      contest.settings.isPrintRequestEnabled,
                      "[slug].(dashboard).about.labelIsPrintRequestEnabled",
                      "[slug].(dashboard).about.labelIsPrintRequestDisabled",
                      "submission-print-ticket",
                    )}
                    {getSettingItem(
                      contest.settings.isSpectatorEnabled,
                      "[slug].(dashboard).about.labelIsSpectatorEnabled",
                      "[slug].(dashboard).about.labelIsSpectatorDisabled",
                      "spectator",
                    )}
                  </ul>
                </section>
              </div>

              <Separator className="my-1" />
              <section className="flex flex-col items-center text-center">
                <p className="text-muted-foreground mb-3 text-xs font-semibold tracking-wide uppercase">
                  <FormattedMessage id="[slug].(dashboard).about.labelContestUrl" />
                </p>
                <div className="rounded-md border bg-white p-3">
                  <QRCodeSVG
                    value={contestUrl}
                    size={160}
                    title={contestUrl}
                    data-testid="contest-url-qr-code"
                  />
                </div>
                <a
                  href={contestUrl}
                  className="mt-3 text-sm font-medium break-all underline-offset-4 hover:underline"
                  data-testid="contest-url"
                >
                  {contestUrl}
                </a>
              </section>
            </div>
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}
