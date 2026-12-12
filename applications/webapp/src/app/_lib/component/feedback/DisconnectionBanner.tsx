import { UnplugIcon } from "lucide-react";

import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";

export function DisconnectionBanner() {
  return (
    <div
      className="bg-destructive dark:text-background flex items-center justify-center gap-2 px-3 py-1 text-center text-sm font-medium text-white [&_svg]:shrink-0"
      role="alert"
      data-testid="disconnection-banner"
    >
      <UnplugIcon size={16} />
      <FormattedMessage id="_lib.component.feedback.DisconnectionBanner.message" />
    </div>
  );
}
