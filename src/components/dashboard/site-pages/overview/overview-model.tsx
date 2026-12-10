import { memo } from "react";
import { ArrowDownIcon, ArrowUpIcon } from "@phosphor-icons/react";

export const METRIC_AREA_COLOR = "var(--color-chart-1)";
/** The previous period: orange, a distinct hue that keeps 3:1 on the panel. */
export const COMPARISON_AREA_COLOR = "var(--color-chart-secondary)";
export function formatChangeRate(value: number | null): string | null {
  if (value === null) return null;
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;
}
export function changeRateClass(
  value: number | null,
  lowerIsBetter = false,
): string {
  if (value === null) return "text-muted-foreground";
  const isImprovement = lowerIsBetter ? value <= 0 : value >= 0;
  return isImprovement ? "text-success" : "text-destructive";
}
export const ChangeRateInline = memo(function ChangeRateInline({
  value,
  lowerIsBetter = false,
}: {
  value: number | null;
  lowerIsBetter?: boolean;
}) {
  if (value === null) return null;
  const Icon = value >= 0 ? ArrowUpIcon : ArrowDownIcon;
  // As Plausible: the arrow says which way and whether that's good, so only
  // it takes the color, and the number is the size of the change.
  return (
    <span className="oa-change">
      <Icon
        aria-hidden
        data-direction={value >= 0 ? "up" : "down"}
        className={changeRateClass(value, lowerIsBetter)}
      />
      {`${Math.abs(value).toFixed(1)}%`}
    </span>
  );
});
