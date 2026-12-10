import type { ComponentType } from "react";

/**
 * A legend key for a previous period: a short dashed line in the series'
 * colour, as the chart draws it, so the key matches the line and not a
 * filled area. For a chart config's `icon`.
 */
export function dashedKey(color: string): ComponentType<{
  className?: string;
}> {
  function DashedKey() {
    return (
      <svg
        aria-hidden
        viewBox="0 0 12 10"
        className="h-2.5 w-3 shrink-0"
        style={{ color }}
      >
        <path d="M0 5h4.5M7.5 5H12" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  return DashedKey;
}
