import { cn } from "../../lib/utils";

export type SpinnerProps = React.ComponentProps<"span">;

/** Optic's spinner: a ring with an accent arc, sized by its class (16px). */
function Spinner({ className, ...props }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn("o-spinner size-4", className)}
      {...props}
    />
  );
}

export { Spinner };
