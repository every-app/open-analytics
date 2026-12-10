import { cn } from "../../lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("o-skel rounded-md", className)}
      {...props}
    />
  );
}

export { Skeleton };

export type SkeletonProps = React.ComponentPropsWithRef<typeof Skeleton>;
