import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Alert, AlertDescription } from "@/app/_lib/component/shadcn/alert";
import {
  CONTEST_MEMBERS_MAX_COUNT,
  MEMBER_LOGIN_MAX_LENGTH,
  MEMBER_NAME_MAX_LENGTH,
  MEMBER_PASSWORD_MAX_LENGTH,
} from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import {
  HelpDetails,
  HelpExample,
} from "@/app/[slug]/(dashboard)/_common/settings/SettingsHelp";

type Props = {
  count: number;
};

/**
 * The help of the members tab: the number of members, their limits and the
 * formats of the member files, with examples.
 */
export function SettingsPageMembersHelp({ count }: Props) {
  return (
    <Alert className="bg-muted/50 mt-4 w-full py-2" data-testid="members-help">
      <AlertDescription className="text-xs">
        <p>
          <FormattedMessage
            id="[slug].(dashboard)._common.settings.SettingsPageMembersHelp.count"
            values={{
              count: count,
              max: CONTEST_MEMBERS_MAX_COUNT,
            }}
          />{" "}
          <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersHelp.load" />
        </p>
        <p>
          <FormattedMessage
            id="[slug].(dashboard)._common.settings.SettingsPageMembersHelp.limits"
            values={{
              nameMax: MEMBER_NAME_MAX_LENGTH,
              loginMax: MEMBER_LOGIN_MAX_LENGTH,
              passwordMax: MEMBER_PASSWORD_MAX_LENGTH,
            }}
          />
        </p>
        <div className="mt-2">
          <HelpDetails summaryId="[slug].(dashboard)._common.settings.SettingsPageMembersHelp.format">
            <ul className="list-disc pl-4">
              <li>
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersHelp.csv" />
              </li>
              <li>
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersHelp.json" />
              </li>
            </ul>
            <HelpExample
              label="members.csv"
              id="[slug].(dashboard)._common.settings.SettingsPageMembersHelp.csvExample"
            />
            <HelpExample
              label="members.json"
              id="[slug].(dashboard)._common.settings.SettingsPageMembersHelp.jsonExample"
            />
          </HelpDetails>
        </div>
      </AlertDescription>
    </Alert>
  );
}
