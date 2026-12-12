import { expect, Page } from "@playwright/test";

import { Actor } from "@/test/actor/Actor";
import { Leaderboard } from "@/test/entity/Leaderboard";
import { Member } from "@/test/entity/Member";

export class ActorOnLeaderboardPage extends Actor {
  constructor(page: Page, member: Member) {
    super(page, member);
  }

  async checkLeaderboard(leaderboard: Leaderboard) {
    const leaderboardTable = this.page.getByTestId("leaderboard-table");

    const memberRows = leaderboardTable.getByTestId("leaderboard-member-row");
    await expect(memberRows).toHaveCount(leaderboard.rows.length);

    for (let i = 0; i < leaderboard.rows.length; i++) {
      const memberRow = memberRows.nth(i);
      const row = leaderboard.rows[i];
      await memberRow.scrollIntoViewIfNeeded();

      const rankCell = memberRow.getByTestId("member-rank");
      const nameCell = memberRow.getByTestId("member-name");
      const scoreCell = memberRow.getByTestId("member-score");
      const penaltyCell = memberRow.getByTestId("member-penalty");
      const problemCells = memberRow.getByTestId("member-problem");

      await expect(rankCell).toHaveText(String(i + 1));
      await expect(nameCell).toHaveText(row.memberName);
      await expect(scoreCell).toHaveText(String(row.score));
      await expect(penaltyCell).not.toBeEmpty();
      await expect(problemCells).toHaveCount(row.cells.length);

      for (let j = 0; j < row.cells.length; j++) {
        const problemCell = problemCells.nth(j);
        // The visible value; the cell also holds a description read by screen readers
        const problemValue = problemCell.getByTestId("problem-status-value");
        const problem = row.cells[j];

        if (problem.isAccepted) {
          // "<minutes>" or "<minutes> +<wrong>"
          await expect(problemValue).toHaveText(
            problem.wrongSubmissions > 0
              ? new RegExp(`^\\d+ \\+${problem.wrongSubmissions}$`)
              : /^\d+$/,
          );
        } else if (problem.wrongSubmissions > 0) {
          await expect(problemValue).toHaveText(
            new RegExp(`^\\+${problem.wrongSubmissions}$`),
          );
        } else {
          await expect(problemCell).toBeEmpty();
        }
      }
    }
  }

  async checkRevealer() {
    const revealerButton = this.page.getByTestId("revealer");
    await revealerButton.scrollIntoViewIfNeeded();
    await revealerButton.click();

    const revealerDialog = this.page.getByTestId("revealer-dialog");
    await expect(revealerDialog).toBeVisible();

    await revealerDialog.getByRole("button", { name: "Close" }).click();
  }
}
