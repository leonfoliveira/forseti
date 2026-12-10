import { screen } from "@testing-library/react";

import { SettingsPageMembersHelp } from "@/app/[slug]/(dashboard)/_common/settings/SettingsPageMembersHelp";
import { renderWithProviders } from "@/test/render-with-providers";

describe("SettingsPageMembersHelp", () => {
  it("shows the count, the limits, the file formats and the examples", async () => {
    await renderWithProviders(<SettingsPageMembersHelp count={7} />);

    expect(screen.getByTestId("members-help")).toHaveTextContent(
      "7 of up to 500 members.",
    );
    expect(screen.getByTestId("members-help")).toHaveTextContent(
      "Names have up to 50 characters, logins up to 30 and passwords up to 30.",
    );
    expect(screen.getByTestId("members-help")).toHaveTextContent(
      "CSV: one member per line, without a header, as name,type,login,password,ip.",
    );
    const examples = screen.getAllByTestId("settings-help-example");
    expect(examples).toHaveLength(2);
    expect(examples[0]).toHaveTextContent("Team 1,CONTESTANT,team1,secret");
    expect(examples[1]).toHaveTextContent('"login": "team1"');
  });
});
