import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";

/**
 * Displays a 403 Forbidden error page.
 */
export default function ForbiddenPage() {
  return (
    <main className="flex h-screen flex-col items-center justify-center">
      <h1
        className="text-primary font-mono text-7xl font-bold tracking-tight"
        data-testid="code"
      >
        403
      </h1>
      <h2
        className="text-muted-foreground mt-4 text-base"
        data-testid="description"
      >
        <FormattedMessage id="error.ForbiddenPage.text" />
      </h2>
    </main>
  );
}
