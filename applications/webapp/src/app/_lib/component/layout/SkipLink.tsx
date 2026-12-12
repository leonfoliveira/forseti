import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { MAIN_CONTENT_ID } from "@/app/_lib/component/page/Page";

/**
 * A link that keyboard and screen reader users reach first, which moves focus past the header and
 * navigation to the page's main content. It is visible only while focused.
 */
export function SkipLink() {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      className="bg-primary text-primary-foreground focus-visible:ring-ring sr-only z-50 rounded-md px-4 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus-visible:ring-[3px]"
      data-testid="skip-link"
    >
      <FormattedMessage id="_lib.component.layout.SkipLink.message" />
    </a>
  );
}
