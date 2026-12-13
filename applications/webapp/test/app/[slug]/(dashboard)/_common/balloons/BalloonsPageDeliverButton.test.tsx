import { act, fireEvent, screen } from "@testing-library/react";

import { useToast } from "@/app/_lib/hook/useToast";
import { BalloonsPageDeliverButton } from "@/app/[slug]/(dashboard)/_common/balloons/BalloonsPageDeliverButton";
import { Composition } from "@/config/composition";
import {
  MockBalloonResponseDTO,
  MockContestResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

describe("BalloonsPageDeliverButton", () => {
  const contest = MockContestResponseDTO();
  const balloon = MockBalloonResponseDTO({ version: 3 });

  it("delivers the balloon from the version shown", async () => {
    const delivered = { ...balloon, deliveredAt: "2026-01-01T12:10:00.000Z" };
    (Composition.balloonWriter.deliver as jest.Mock).mockResolvedValueOnce(
      delivered,
    );
    const onDeliver = jest.fn();
    await renderWithProviders(
      <BalloonsPageDeliverButton balloon={balloon} onDeliver={onDeliver} />,
      { contest },
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("deliver-balloon-button"));
    });

    expect(Composition.balloonWriter.deliver).toHaveBeenCalledWith(
      contest.id,
      balloon.id,
      3,
    );
    expect(onDeliver).toHaveBeenCalledWith(delivered);
  });

  it("shows an error toast when the delivery fails", async () => {
    (Composition.balloonWriter.deliver as jest.Mock).mockRejectedValueOnce(
      new Error("failed"),
    );
    const onDeliver = jest.fn();
    await renderWithProviders(
      <BalloonsPageDeliverButton balloon={balloon} onDeliver={onDeliver} />,
      { contest },
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("deliver-balloon-button"));
    });

    expect(useToast().error).toHaveBeenCalledWith(
      "[slug].(dashboard)._common.balloons.BalloonsPageDeliverButton.deliverFailed",
    );
    expect(onDeliver).not.toHaveBeenCalled();
  });
});
