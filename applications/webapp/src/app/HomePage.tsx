import { useTranslation } from "react-i18next";

import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Page } from "@/app/_lib/component/page/Page";
import { Theme, useTheme } from "@/app/_lib/provider/ThemeProvider";

/**
 * The home page of the web application.
 * Displays the app logo and instructions for accessing contests.
 */
export default function HomePage() {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <Page title="HomePage.pageTitle" description="HomePage.pageDescription">
      <div className="flex min-h-screen flex-col items-center justify-center p-8">
        <div className="text-center">
          <img
            src={theme === Theme.DARK ? "/icon-dark.png" : "/icon-light.png"}
            alt={t("HomePage.altLogo")}
            width={160}
            height={160}
            data-testid="logo-image"
            className="mx-auto mb-6"
          />

          <div className="mx-auto max-w-2xl space-y-6">
            <h1
              className="text-3xl font-semibold tracking-tight sm:text-4xl"
              data-testid="welcome-title"
            >
              <FormattedMessage id="HomePage.welcome" />
            </h1>

            <div className="space-y-4">
              <p
                className="text-muted-foreground text-base"
                data-testid="contest-access-info"
              >
                <FormattedMessage id="HomePage.instructions1" />
              </p>

              <div className="bg-card rounded-lg border px-4 py-3 shadow-xs">
                <code
                  className="text-primary font-mono text-lg"
                  data-testid="url-format"
                >
                  <FormattedMessage id="HomePage.path" />
                </code>
              </div>

              <p
                className="text-muted-foreground text-sm"
                data-testid="url-format-description"
              >
                <FormattedMessage id="HomePage.instructions2" />
              </p>

              <p
                className="text-muted-foreground text-sm"
                data-testid="contact-admin"
              >
                <FormattedMessage id="HomePage.instructions3" />
              </p>
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}
