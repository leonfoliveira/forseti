import { screen } from "@testing-library/react";

import { SettingsPageProblemsHelp } from "@/app/[slug]/(dashboard)/_common/settings/SettingsPageProblemsHelp";
import { renderWithProviders } from "@/test/render-with-providers";

describe("SettingsPageProblemsHelp", () => {
  it("shows the count, the package format and the examples", async () => {
    await renderWithProviders(<SettingsPageProblemsHelp count={3} />);

    expect(screen.getByTestId("problems-help")).toHaveTextContent(
      "3 of up to 20 problems.",
    );
    expect(screen.getByTestId("problems-help")).toHaveTextContent(
      "A .zip with one folder per problem, ordered as ls -v lists them.",
    );
    const examples = screen.getAllByTestId("settings-help-example");
    expect(examples).toHaveLength(2);
    expect(examples[0]).toHaveTextContent("problems.zip");
    expect(examples[1]).toHaveTextContent('"type": "CUSTOM"');
  });
});
