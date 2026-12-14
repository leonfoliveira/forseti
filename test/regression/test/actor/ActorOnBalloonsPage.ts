import { expect, Page } from "playwright/test";

import { Actor } from "@/test/actor/Actor";
import { Balloon, BalloonStatus } from "@/test/entity/Balloon";
import { Member } from "@/test/entity/Member";

export class ActorOnBalloonsPage extends Actor {
  constructor(page: Page, member: Member) {
    super(page, member);
  }

  async checkBalloons(balloons: Balloon[]) {
    const balloonRows = this.page
      .getByTestId("balloons-table")
      .getByTestId("balloon-row");
    await expect(balloonRows).toHaveCount(balloons.length);

    for (let i = 0; i < balloons.length; i++) {
      const balloonRow = balloonRows.nth(i);
      const balloon = balloons[i];
      await balloonRow.scrollIntoViewIfNeeded();

      await expect(
        balloonRow.getByTestId("balloon-submitted-at"),
      ).not.toBeEmpty();
      await expect(balloonRow.getByTestId("balloon-contestant")).toHaveText(
        balloon.member.name,
      );
      await expect(balloonRow.getByTestId("balloon-problem")).toHaveText(
        balloon.problem.letter,
      );
      await expect(balloonRow.getByTestId("balloon-status")).toHaveText(
        balloon.status,
      );
      await expect(
        balloonRow.getByTestId("deliver-balloon-button"),
      ).toHaveCount(balloon.status === BalloonStatus.PENDING ? 1 : 0);
    }
  }

  async deliverBalloon(index: number) {
    const balloonRow = this.page
      .getByTestId("balloons-table")
      .getByTestId("balloon-row")
      .nth(index);
    await balloonRow.scrollIntoViewIfNeeded();

    await balloonRow.getByTestId("deliver-balloon-button").click();

    await expect(balloonRow.getByTestId("balloon-status")).toHaveText(
      BalloonStatus.DELIVERED,
    );
  }
}
