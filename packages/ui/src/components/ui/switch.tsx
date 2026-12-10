"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";

import { cn } from "../../lib/utils";

function Switch({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: "sm" | "default";
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      // Optic's switch (`o-switch` in src/styles/optic.css): a recessed track
      // with a glass bead. It has one size.
      className={cn("o-switch peer", className)}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="o-switch-thumb pointer-events-none"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };

export type SwitchProps = React.ComponentPropsWithRef<typeof Switch>;
