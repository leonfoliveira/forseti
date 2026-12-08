import { ListenerStatus } from "@/domain/enumerate/ListenerStatus";

type Props = {
  status: ListenerStatus;
};

/**
 * Exposes the live-update listener status as a hidden, stable UI contract, so
 * end-to-end tests wait for the connection instead of sleeping.
 */
export function ListenerStatusMarker({ status }: Props) {
  return <span hidden data-status={status} data-testid="listener-status" />;
}
