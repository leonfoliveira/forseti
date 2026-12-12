import { cn } from "cn";
import { PaletteIcon } from "lucide-react";
import React, { useEffect, useRef } from "react";

import { buttonVariants } from "@/app/_lib/component/shadcn/button";

type Props = React.ComponentProps<"input">;

export function ColorPicker({ onChange, ...props }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const changeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;

    if (changeTimeoutRef.current) {
      clearTimeout(changeTimeoutRef.current);
    }

    changeTimeoutRef.current = setTimeout(() => {
      if (onChange) {
        const syntheticEvent = {
          ...e,
          target: { ...e.target, value },
          currentTarget: { ...e.currentTarget, value },
        } as React.ChangeEvent<HTMLInputElement>;
        onChange(syntheticEvent);
      }
    }, 50);
  };

  useEffect(() => {
    return () => {
      if (changeTimeoutRef.current) {
        clearTimeout(changeTimeoutRef.current);
      }
    };
  }, []);

  return (
    <div className="relative inline-block">
      {/* The color input stays the only focusable control; this wrapper only looks like a button */}
      <div
        className={cn(
          buttonVariants({ variant: "ghost" }),
          "focus-within:border-ring focus-within:ring-ring relative overflow-hidden focus-within:ring-[3px]",
        )}
      >
        <input
          type="color"
          ref={inputRef}
          className="absolute inset-0 h-full w-full cursor-pointer border-0 opacity-0 outline-0"
          {...props}
          onChange={handleChange}
          data-testid="color-input"
        />
        <PaletteIcon className="pointer-events-none relative z-10" />
      </div>
    </div>
  );
}
