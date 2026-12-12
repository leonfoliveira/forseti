import { fireEvent, screen } from "@testing-library/react";
import React from "react";

import { SubmissionsPageJudgingWarning } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageJudgingWarning";
import { renderWithProviders } from "@/test/render-with-providers";

describe("SubmissionsPageJudgingWarning", () => {
  it("explains a stale judging submission", async () => {
    await renderWithProviders(<SubmissionsPageJudgingWarning reason="stale" />);

    fireEvent.focus(screen.getByTestId("submission-stale-judging-warning"));

    expect(
      (await screen.findAllByText(/may not have reached the autojudge/))[0],
    ).toBeInTheDocument();
  });

  it("explains that the submission must be judged manually", async () => {
    await renderWithProviders(
      <SubmissionsPageJudgingWarning reason="manual" />,
    );

    fireEvent.focus(screen.getByTestId("submission-manual-judging-warning"));

    expect(
      (await screen.findAllByText(/must be judged manually/))[0],
    ).toBeInTheDocument();
  });

  it("is a focusable button named after the warning", async () => {
    await renderWithProviders(
      <SubmissionsPageJudgingWarning reason="review" />,
    );

    const warning = screen.getByTestId("submission-review-judging-warning");
    expect(warning.tagName).toBe("BUTTON");
    expect(warning).toHaveAccessibleName(/autojudge/i);
  });
});
