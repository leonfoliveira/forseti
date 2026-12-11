import { fireEvent, screen } from "@testing-library/react";

import { ContestUpdatedBanner } from "@/app/_lib/component/feedback/ContestUpdatedBanner";
import { location, navigate } from "@/test/jest.setup";
import { MockContestResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

describe("ContestUpdatedBanner", () => {
  const contest = MockContestResponseDTO({ slug: "spring-cup" });

  beforeEach(() => {
    jest.clearAllMocks();
    location.pathname = "/spring-cup";
  });

  it("warns that the page is outdated and asks for a reload", async () => {
    await renderWithProviders(<ContestUpdatedBanner slug="spring-cup" />, {
      contest,
    });

    const banner = screen.getByRole("status");
    expect(banner).toHaveTextContent(
      "This contest was changed. This page is out of date and may show errors until you reload it.",
    );
    expect(screen.getByTestId("contest-updated-reload")).toHaveTextContent(
      "Reload now",
    );
  });

  it("reloads the page when the slug did not change", async () => {
    await renderWithProviders(<ContestUpdatedBanner slug="spring-cup" />, {
      contest,
    });

    fireEvent.click(screen.getByTestId("contest-updated-reload"));

    expect(navigate).toHaveBeenCalledWith(0);
  });

  it("redirects to the same page under the new slug", async () => {
    location.pathname = "/spring-cup/leaderboard";
    await renderWithProviders(<ContestUpdatedBanner slug="summer-cup" />, {
      contest,
    });

    fireEvent.click(screen.getByTestId("contest-updated-reload"));

    expect(navigate).toHaveBeenCalledWith("/summer-cup/leaderboard", {
      replace: true,
    });
  });

  it("redirects to the contest root under the new slug", async () => {
    location.pathname = "/spring-cup";
    await renderWithProviders(<ContestUpdatedBanner slug="summer-cup" />, {
      contest,
    });

    fireEvent.click(screen.getByTestId("contest-updated-reload"));

    expect(navigate).toHaveBeenCalledWith("/summer-cup", { replace: true });
  });
});
