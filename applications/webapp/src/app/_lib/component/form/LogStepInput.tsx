import { cn } from "cn";
import React from "react";

import { Input } from "@/app/_lib/component/shadcn/input";

type Props = Omit<React.ComponentProps<typeof Input>, "type" | "step"> & {
  min: number;
  max: number;
  /** Smallest value ArrowDown reaches; must be positive. */
  floor: number;
  /** Value set when stepping from an empty, invalid or non-positive value. */
  fallback: number;
};

/**
 * Number input whose arrow keys step through powers of ten (ArrowUp multiplies
 * by 10, ArrowDown divides by 10), for values spanning several orders of
 * magnitude where a linear step is useless. Typing any value still works.
 */
export function LogStepInput({
  min,
  max,
  floor,
  fallback,
  className,
  onKeyDown,
  ...props
}: Props) {
  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event);
    if (
      event.defaultPrevented ||
      (event.key !== "ArrowUp" && event.key !== "ArrowDown")
    ) {
      return;
    }
    event.preventDefault();

    const next = LogStepInput.step(
      parseFloat(event.currentTarget.value),
      event.key === "ArrowUp" ? 1 : -1,
      { floor, max, fallback },
    );
    props.onChange?.({
      target: { value: next },
    } as React.ChangeEvent<HTMLInputElement>);
  }

  return (
    <Input
      {...props}
      type="number"
      step="any"
      min={min}
      max={max}
      onKeyDown={handleKeyDown}
      className={cn(
        "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
        className,
      )}
    />
  );
}

/**
 * Moves value to the next power of ten in the given direction, clamped to
 * [floor, max]. A value between powers snaps to the nearest one in that
 * direction; an invalid or non-positive value becomes the fallback.
 */
LogStepInput.step = function (
  value: number,
  direction: 1 | -1,
  bounds: { floor: number; max: number; fallback: number },
): string {
  if (!Number.isFinite(value) || value <= 0) {
    return LogStepInput.format(bounds.fallback);
  }

  // Round the logarithm to absorb floating-point noise such as log10(0.001).
  const exponent = Math.round(Math.log10(value) * 1e9) / 1e9;
  const nextExponent =
    direction === 1 ? Math.floor(exponent) + 1 : Math.ceil(exponent) - 1;
  const next = Math.min(bounds.max, Math.max(bounds.floor, 10 ** nextExponent));
  return LogStepInput.format(next);
};

/** Formats without exponent notation, e.g. 1e-7 as "0.0000001". */
LogStepInput.format = function (value: number): string {
  const decimals = Math.max(0, -Math.floor(Math.log10(value)));
  return value.toFixed(Math.min(decimals, 100));
};
