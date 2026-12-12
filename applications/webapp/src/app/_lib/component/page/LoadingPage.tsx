import { LoaderIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

/**
 * Displays a loading spinner centered on the page, announced to screen readers as a status.
 * It is also the fallback while the translations load, so it must not suspend waiting for them.
 */
export function LoadingPage() {
  const { t, ready } = useTranslation(undefined, { useSuspense: false });

  return (
    <main className="flex h-dvh items-center justify-center" aria-busy="true">
      <div role="status">
        <LoaderIcon
          className="text-muted-foreground animate-spin motion-reduce:animate-none"
          size={32}
          strokeWidth={1.75}
          data-testid="loader"
        />
        <span className="sr-only">
          {ready ? t("_lib.component.page.LoadingPage.message") : "Loading"}
        </span>
      </div>
    </main>
  );
}
