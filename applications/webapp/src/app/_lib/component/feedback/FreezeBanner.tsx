import { SnowflakeIcon } from "lucide-react";

import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";

export function FreezeBanner() {
  return (
    <div
      className="[&_svg]:shrink-0 bg-info text-white dark:text-background flex items-center justify-center gap-2 px-3 py-1 text-center text-sm font-medium"
      data-testid="freeze-banner"
    >
      <SnowflakeIcon size={16} />
      <FormattedMessage id="_lib.component.feedback.FreezeBanner.message" />
    </div>
  );
}
