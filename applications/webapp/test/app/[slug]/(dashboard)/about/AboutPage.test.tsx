import { screen } from "@testing-library/react";

import AboutPage from "@/app/[slug]/(dashboard)/about/AboutPage";
import { AutoJudgeMode } from "@/domain/enumerate/AutoJudgeMode";
import { MockContestResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

describe("AboutPage", () => {
  it("shows contest metadata and supported languages", async () => {
    await renderWithProviders(<AboutPage />, {
      contest: MockContestResponseDTO({
        title: "Spring contest",
        settings: {
          ...MockContestResponseDTO().settings,
          autoJudgeMode: AutoJudgeMode.DISABLED,
        },
      }),
    });

    expect(screen.getByTestId("title")).toHaveTextContent("Spring contest");
    expect(screen.getByTestId("language-CPP_17")).toHaveTextContent(
      "GNU G++17 13 (-O2)",
    );
    expect(screen.getByTestId("auto-judge-disabled")).toBeInTheDocument();
    expect(screen.getByTestId("clarification-enabled")).toBeInTheDocument();
    expect(
      screen.getByTestId("submission-print-ticket-enabled"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("spectator-enabled")).toBeInTheDocument();
  });

  it.each([
    [AutoJudgeMode.ENABLED, "Auto Judge Enabled"],
    [
      AutoJudgeMode.RECOMMEND_AC_WA,
      "Auto Judge Recommends Accepted and Wrong Answer",
    ],
    [AutoJudgeMode.RECOMMEND_ALL, "Auto Judge Recommends All Verdicts"],
  ])("shows the autojudge mode %s as enabled", async (mode, label) => {
    await renderWithProviders(<AboutPage />, {
      contest: MockContestResponseDTO({
        settings: {
          ...MockContestResponseDTO().settings,
          autoJudgeMode: mode,
        },
      }),
    });

    const item = screen.getByTestId("auto-judge-enabled").closest("li");
    expect(item).toHaveTextContent(label);
  });

  it("shows the contest link and its QR code", async () => {
    await renderWithProviders(<AboutPage />, {
      contest: MockContestResponseDTO({ slug: "spring-contest" }),
    });

    const url = "https://www.forseti.test/spring-contest";
    expect(screen.getByTestId("contest-url")).toHaveTextContent(url);
    expect(screen.getByTestId("contest-url")).toHaveAttribute("href", url);
    expect(screen.getByTestId("contest-url-qr-code")).toBeInTheDocument();
    expect(screen.getByTitle(url)).toBeInTheDocument();
  });
});
