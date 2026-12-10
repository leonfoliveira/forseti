import { screen } from "@testing-library/react";

import AboutPage from "@/app/[slug]/(dashboard)/about/AboutPage";
import { MockContestResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

describe("AboutPage", () => {
  it("shows contest metadata and supported languages", async () => {
    await renderWithProviders(<AboutPage />, {
      contest: MockContestResponseDTO({
        title: "Spring contest",
        settings: {
          ...MockContestResponseDTO().settings,
          isAutoJudgeEnabled: false,
        },
      }),
    });

    expect(screen.getByTestId("title")).toHaveTextContent("Spring contest");
    expect(screen.getByTestId("language-CPP_17")).toHaveTextContent("C++ 17");
    expect(screen.getByTestId("auto-judge-disabled")).toBeInTheDocument();
    expect(screen.getByTestId("clarification-enabled")).toBeInTheDocument();
    expect(
      screen.getByTestId("submission-print-ticket-enabled"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("spectator-enabled")).toBeInTheDocument();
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
