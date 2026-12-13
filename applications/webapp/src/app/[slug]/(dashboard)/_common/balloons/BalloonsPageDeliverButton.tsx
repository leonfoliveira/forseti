import { CheckIcon } from "lucide-react";

import { AsyncButton } from "@/app/_lib/component/form/AsyncButton";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import { useAppSelector } from "@/app/_lib/store/Store";
import { Composition } from "@/config/composition";
import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";

type Props = {
  balloon: BalloonResponseDTO;
  onDeliver: (balloon: BalloonResponseDTO) => void;
};

export function BalloonsPageDeliverButton({ balloon, onDeliver }: Props) {
  const contestId = useAppSelector((state) => state.contest.id);
  const deliverState = useLoadableState();
  const toast = useToast();

  async function deliver() {
    deliverState.start();
    try {
      const delivered = await Composition.balloonWriter.deliver(
        contestId,
        balloon.id,
        balloon.version,
      );
      onDeliver(delivered);
      deliverState.finish();
    } catch (error) {
      await deliverState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.balloons.BalloonsPageDeliverButton.deliverFailed",
          ),
      });
    }
  }

  return (
    <AsyncButton
      type="button"
      size="xs"
      onClick={deliver}
      isLoading={deliverState.isLoading}
      data-testid="deliver-balloon-button"
    >
      <CheckIcon />
      <FormattedMessage id="[slug].(dashboard)._common.balloons.BalloonsPageDeliverButton.deliver" />
    </AsyncButton>
  );
}
