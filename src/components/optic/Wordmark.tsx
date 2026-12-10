import { cn } from "@/lib/utils";

/**
 * OpenAnalytics' lockup: the silver tree and the name, set like OpenSEO's
 * wordmark. Its height comes from the parent's `--o-brand-h` (`o-brand`,
 * `o-brand-sm`), 24px by default.
 */
export function Wordmark({
  className,
  name = "OpenAnalytics",
}: {
  className?: string;
  name?: string;
}) {
  return (
    <span className={cn("o-wordmark", className)}>
      <img src="/favicon.svg" alt="" width={24} height={24} decoding="sync" />
      <span>{name}</span>
    </span>
  );
}
