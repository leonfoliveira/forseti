import { UnplugIcon } from "lucide-react";

import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";

export function DisconnectionBanner() {
  return (
    <div
      className="flex items-center justify-center gap-1 bg-red-600 text-center text-sm text-white"
      data-testid="disconnection-banner"
    >
      <UnplugIcon size={16} />
      <FormattedMessage id="_lib.component.feedback.DisconnectionBanner.message" />
    </div>
  );
}
