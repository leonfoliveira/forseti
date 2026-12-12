import { PauseIcon } from "lucide-react";

import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";

export function PauseBanner() {
  return (
    <div
      className="bg-warning-banner text-foreground dark:text-background flex items-center justify-center gap-2 px-3 py-1 text-center text-sm font-medium [&_svg]:shrink-0"
      role="status"
      data-testid="pause-banner"
    >
      <PauseIcon size={16} />
      <FormattedMessage id="_lib.component.feedback.PauseBanner.message" />
    </div>
  );
}
