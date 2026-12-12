import type { ParseKeys } from "i18next";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";

/**
 * The id of the page's main landmark, which the skip link moves focus to.
 */
export const MAIN_CONTENT_ID = "main-content";

type Props = {
  title: ParseKeys;
  description: ParseKeys;
  /**
   * The page's level-one heading, visible only to screen readers.
   * Leave it out when the page renders its own visible `<h1>`.
   */
  heading?: ParseKeys;
  children: React.ReactNode;
};

/**
 * Displays a page with the given title and description in the metadata, and renders the children
 * inside the page's main landmark.
 *
 * When the member navigates to the page from another one, focus moves to the page's main landmark,
 * so screen readers announce the new page instead of staying on the link that was used.
 * The first page loaded keeps the browser's default focus.
 */
export function Page({ title, description, heading, children }: Props) {
  const { t } = useTranslation();
  const { key } = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // React Router gives the first history entry the key "default"
    if (key !== "default") {
      mainRef.current?.focus();
    }
  }, []);

  return (
    <>
      <title>{t(title)}</title>
      <meta name="description" content={t(description)} />
      <main
        id={MAIN_CONTENT_ID}
        ref={mainRef}
        tabIndex={-1}
        aria-labelledby={heading ? `${MAIN_CONTENT_ID}-heading` : undefined}
        className="flex flex-1 flex-col outline-none"
      >
        {heading && (
          <h1 id={`${MAIN_CONTENT_ID}-heading`} className="sr-only">
            {t(heading)}
          </h1>
        )}
        {children}
      </main>
    </>
  );
}
