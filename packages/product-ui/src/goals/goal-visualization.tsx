import { AutoResizer } from "@insightflare/ui/auto-resizer";
import { AutoTransition } from "@insightflare/ui/auto-transition";
import { Skeleton } from "@insightflare/ui/skeleton";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";

export interface GoalMetricComparisonDisplay {
  readonly direction: "up" | "down";
  readonly text: string;
}

export interface GoalMetricDisplay {
  readonly label: string;
  readonly conversionRate: string;
  readonly convertedCount: string;
  readonly totalCount: string;
  readonly loading: boolean;
  readonly transitionKey: string;
  readonly comparison: {
    readonly loading: boolean;
    readonly transitionKey: string;
    readonly change: GoalMetricComparisonDisplay | null;
  } | null;
}

export interface GoalConversionProgressDisplay {
  readonly label: string;
  readonly value: number;
  readonly valueText: string;
  readonly loading: boolean;
  readonly transitionKey: string;
  readonly comparison: {
    readonly label: string;
    readonly value: number;
    readonly valueText: string;
    readonly loading: boolean;
    readonly transitionKey: string;
  } | null;
}

/** Props-only rendering contract for the goal summary visualization. */
export interface GoalVisualizationProps {
  readonly visitors: GoalMetricDisplay;
  readonly sessions: GoalMetricDisplay;
  readonly visitorConversion: GoalConversionProgressDisplay;
}

function ChangeRateInline({
  change,
}: {
  readonly change: GoalMetricComparisonDisplay;
}) {
  const Icon = change.direction === "up" ? ArrowUpIcon : ArrowDownIcon;
  return (
    // As the dashboard's: only the arrow takes the colour.
    <span className="inline-flex items-center gap-0.5 text-xs leading-4 text-muted-foreground tabular-nums">
      <Icon
        aria-hidden
        className={`size-3 ${change.direction === "up" ? "text-success" : "text-destructive"}`}
      />
      {change.text}
    </span>
  );
}

function Metric({
  label,
  conversionRate,
  convertedCount,
  totalCount,
  loading,
  transitionKey,
  comparison,
}: GoalMetricDisplay) {
  const comparisonContent = comparison?.loading ? (
    <Skeleton className="h-4 w-28 max-w-full" />
  ) : comparison?.change ? (
    <ChangeRateInline change={comparison.change} />
  ) : null;

  return (
    <div className="min-w-0 space-y-1 border-l pl-3 first:border-l-0 first:pl-0">
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      <AutoResizer className="min-w-0" duration={0.2}>
        <div className="min-w-0">
          <AutoTransition
            initial={false}
            transitionKey={transitionKey}
            duration={0.18}
            type="fade"
            presenceMode="wait"
            className="min-h-7"
          >
            {loading ? (
              <Skeleton key="loading" className="h-7 w-36 max-w-full" />
            ) : (
              <div
                key="ready"
                className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 @max-[26rem]:flex-col"
              >
                <span className="text-xl font-semibold leading-7 text-foreground tabular-nums">
                  {conversionRate}
                </span>
                <span
                  aria-hidden="true"
                  className="text-muted-foreground @max-[26rem]:hidden"
                >
                  ·
                </span>
                <span className="text-lg font-semibold text-muted-foreground tabular-nums">
                  {convertedCount}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    / {totalCount}
                  </span>
                </span>
              </div>
            )}
          </AutoTransition>
          {comparisonContent ? (
            <AutoTransition
              initial={false}
              transitionKey={comparison?.transitionKey}
              duration={0.18}
              type="fade"
              presenceMode="wait"
              className="mt-1 min-h-4"
            >
              <div key="comparison">{comparisonContent}</div>
            </AutoTransition>
          ) : null}
        </div>
      </AutoResizer>
    </div>
  );
}

function VisitorConversionBar({
  label,
  value,
  valueText,
  loading,
  transitionKey,
  comparison,
}: GoalConversionProgressDisplay) {
  return (
    <div className="mt-5 min-w-0">
      <AutoResizer className="min-w-0" duration={0.2}>
        <div>
          <div className="space-y-1">
            <div className="h-2 w-full">
              <AutoTransition
                initial={false}
                transitionKey={transitionKey}
                duration={0.18}
                type="fade"
                presenceMode="wait"
                className="h-full w-full overflow-hidden rounded-full bg-[var(--o-fill,var(--muted))]"
              >
                {loading ? (
                  <Skeleton key="loading" className="h-full w-full" />
                ) : (
                  <div
                    key="ready"
                    className="h-full"
                    role="progressbar"
                    aria-label={label}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={value}
                    aria-valuetext={valueText}
                  >
                    <div
                      className="h-full rounded-full bg-[var(--chart-1)] transition-[width] motion-reduce:transition-none"
                      style={{ width: `${value.toFixed(2)}%` }}
                    />
                  </div>
                )}
              </AutoTransition>
            </div>
            {comparison ? (
              <div className="h-1 w-full">
                <AutoTransition
                  initial={false}
                  transitionKey={comparison.transitionKey}
                  duration={0.18}
                  type="fade"
                  presenceMode="wait"
                  className="h-full overflow-hidden rounded-full bg-[var(--o-fill,var(--muted))]"
                >
                  {comparison.loading ? (
                    <Skeleton
                      key="comparison-loading"
                      className="h-full w-full"
                    />
                  ) : (
                    <div
                      key="comparison-ready"
                      className="h-full"
                      role="progressbar"
                      aria-label={comparison.label}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={comparison.value}
                      aria-valuetext={comparison.valueText}
                    >
                      <div
                        className="h-full rounded-full bg-[var(--chart-secondary)] transition-[width] motion-reduce:transition-none"
                        style={{
                          width: `${comparison.value.toFixed(2)}%`,
                        }}
                      />
                    </div>
                  )}
                </AutoTransition>
              </div>
            ) : null}
          </div>
        </div>
      </AutoResizer>
    </div>
  );
}

export function GoalVisualization({
  visitors,
  sessions,
  visitorConversion,
}: GoalVisualizationProps) {
  return (
    // Where the two columns are too narrow for a rate and its counts on one
    // line (a phone), the counts take their own line in both.
    <div className="@container min-w-0">
      <div className="grid min-w-0 grid-cols-2 gap-4">
        <Metric {...visitors} />
        <Metric {...sessions} />
      </div>
      <VisitorConversionBar {...visitorConversion} />
    </div>
  );
}
