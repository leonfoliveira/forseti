import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Alert, AlertDescription } from "@/app/_lib/component/shadcn/alert";
import { CONTEST_PROBLEMS_MAX_COUNT } from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import {
  HelpDetails,
  HelpExample,
} from "@/app/[slug]/(dashboard)/_common/settings/SettingsHelp";

type Props = {
  count: number;
};

/**
 * The help of the problems tab: the number of problems and the format of the
 * problem package, with examples.
 */
export function SettingsPageProblemsHelp({ count }: Props) {
  return (
    <Alert className="bg-muted/50 mt-4 w-full py-2" data-testid="problems-help">
      <AlertDescription className="text-xs">
        <p>
          <FormattedMessage
            id="[slug].(dashboard)._common.settings.SettingsPageProblemsHelp.count"
            values={{
              count: count,
              max: CONTEST_PROBLEMS_MAX_COUNT,
            }}
          />{" "}
          <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsHelp.load" />
        </p>
        <div className="mt-2">
          <HelpDetails summaryId="[slug].(dashboard)._common.settings.SettingsPageProblemsHelp.format">
            <ul className="list-disc pl-4">
              <li>
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsHelp.folders" />
              </li>
              <li>
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsHelp.folderContents" />
              </li>
            </ul>
            <HelpExample
              label="problems.zip"
              id="[slug].(dashboard)._common.settings.SettingsPageProblemsHelp.zipExample"
            />
            <HelpExample
              label="A/problem.json"
              id="[slug].(dashboard)._common.settings.SettingsPageProblemsHelp.jsonExample"
            />
          </HelpDetails>
        </div>
      </AlertDescription>
    </Alert>
  );
}
