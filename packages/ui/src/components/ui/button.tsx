import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "../../lib/utils";

// The app wears Optic, OpenSEO's finish: every button is an Optic button
// (`o-btn` in src/styles/optic.css), so these variants only pick its classes.
// `destructive` is Optic's danger button (red text) that opens a confirmation;
// the confirmation's own button is `o-btn-destroy`.
const buttonVariants = cva(
  "o-btn [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "o-btn-primary",
        outline: "o-btn-secondary",
        secondary: "o-btn-secondary",
        ghost: "o-btn-quiet",
        destructive: "o-btn-secondary o-btn-danger",
        link: "o-btn-link",
      },
      size: {
        default: "",
        xs: "o-sm",
        sm: "o-sm",
        lg: "o-lg",
        icon: "o-icon-btn",
        "icon-xs": "o-sm o-icon-btn",
        "icon-sm": "o-sm o-icon-btn",
        "icon-lg": "o-lg o-icon-btn",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };

export type ButtonProps = React.ComponentPropsWithRef<typeof Button>;
