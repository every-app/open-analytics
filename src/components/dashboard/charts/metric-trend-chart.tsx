import { useId, useMemo } from "react";
import {
  calculateChartYAxisWidth,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipIndicator,
} from "@insightflare/ui/chart";
import { Spinner } from "@insightflare/ui/spinner";
import {
  Area,
  AreaChart,
  CartesianGrid,
  type TooltipProps,
  XAxis,
  YAxis,
} from "recharts";

import {
  type ChartDateFormatter,
  createChartAxisDateFormatter,
  createChartTooltipDateFormatter,
} from "@/lib/dashboard/chart-time";
import type { DashboardInterval } from "@/lib/dashboard/query-state";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

import { dashedKey } from "./dashed-key";

/** The previous period is drawn dashed; its key is a dashed line too. */
const PreviousPeriodKey = dashedKey("var(--color-chart-secondary)");

export interface MetricTrendPoint {
  timestampMs: number;
  value: number | null;
}

export interface ChartRow {
  timestampMs: number;
  value: number | null;
  /** The line as drawn solid: every finished interval. */
  solidValue?: number | null;
  /** The dashed last stretch into the interval still under way. */
  partialValue?: number | null;
  comparisonTimestampMs?: number;
  comparisonValue?: number | null;
}

const INTERVAL_MS: Record<Exclude<DashboardInterval, "month">, number> = {
  minute: 60_000,
  hour: 3_600_000,
  day: 86_400_000,
  week: 7 * 86_400_000,
};

/** Whether the bucket starting at `startMs` is still under way (today). */
export function isUnfinishedBucket(
  startMs: number,
  interval: DashboardInterval,
  timeZone: string,
  nowMs: number,
): boolean {
  if (startMs > nowMs) return false;
  if (interval === "month") {
    const month = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
    });
    return month.format(startMs) === month.format(nowMs);
  }
  return nowMs < startMs + INTERVAL_MS[interval];
}

type SeriesKey = "value" | "comparisonValue";

/**
 * A value at least as wide as the axis's top tick, which rounds the largest
 * value up (71% is drawn under an 80% tick): the next power of ten.
 */
export function axisLabelBound(max: number): number {
  return max > 0 ? 10 ** Math.ceil(Math.log10(max)) : 0;
}

/**
 * A point with no value on either side (a scroll depth on one day of the
 * range) draws no line, so it gets a dot of its own.
 */
export function isolatedDot(rows: readonly ChartRow[], key: SeriesKey) {
  const hasValue = (row: ChartRow | undefined) =>
    row?.[key] !== undefined && row[key] !== null;
  return function IsolatedDot({
    cx,
    cy,
    index,
  }: {
    cx?: number;
    cy?: number;
    index?: number;
  }) {
    const dotKey = `${key}-${index}`;
    if (
      typeof index !== "number" ||
      !hasValue(rows[index]) ||
      hasValue(rows[index - 1]) ||
      hasValue(rows[index + 1]) ||
      !Number.isFinite(cx) ||
      !Number.isFinite(cy)
    ) {
      return <g key={dotKey} />;
    }
    return (
      <circle key={dotKey} cx={cx} cy={cy} r={3} fill={`var(--color-${key})`} />
    );
  };
}

interface MetricTrendChartProps {
  locale: Locale;
  timeZone: string;
  interval: DashboardInterval;
  label: string;
  points: readonly MetricTrendPoint[];
  formatValue: (value: number) => string;
  /** Counts: the axis ticks whole numbers only. */
  wholeNumbers: boolean;
  /**
   * The same stat over the comparison window: the point paired with each of
   * `points`, at its index, or none where a bucket has no counterpart.
   */
  comparison?: {
    label: string;
    points: readonly (MetricTrendPoint | undefined)[];
  };
  loading: boolean;
  className?: string;
}

// Recharts hands its content its own `label` (the hovered x value), so the
// stat's name goes by another prop.
function MetricTrendTooltip({
  active,
  payload,
  metricLabel,
  comparisonLabel,
  formatValue,
  dateFormatter,
}: TooltipProps<number, string> & {
  metricLabel: string;
  comparisonLabel?: string;
  formatValue: (value: number) => string;
  dateFormatter: ChartDateFormatter;
}) {
  const row = payload?.[0]?.payload as ChartRow | undefined;
  if (!active || !row) return null;
  const lines = [
    {
      key: "value",
      color: "var(--color-value)",
      date: row.timestampMs,
      name: metricLabel,
      value: row.value,
    },
    ...(comparisonLabel && row.comparisonTimestampMs !== undefined
      ? [
          {
            key: "comparisonValue",
            color: "var(--color-comparisonValue)",
            date: row.comparisonTimestampMs,
            name: comparisonLabel,
            value: row.comparisonValue ?? null,
          },
        ]
      : []),
  ];
  return (
    <div className="grid min-w-40 gap-1.5 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-xl">
      {lines.map((line) => (
        <div key={line.key} className="grid gap-1">
          <span className="text-muted-foreground">
            {dateFormatter.format(new Date(line.date))}
          </span>
          <div className="flex items-center gap-2">
            <ChartTooltipIndicator color={line.color} />
            <span className="flex-1 text-muted-foreground">{line.name}</span>
            <span className="font-medium tabular-nums text-foreground">
              {line.value === null ? "—" : formatValue(line.value)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * The dashboard's main graph: one stat per interval across the range, and
 * the comparison's line over it when Compare is on.
 */
export function MetricTrendChart({
  locale,
  timeZone,
  interval,
  label,
  points,
  formatValue,
  wholeNumbers,
  comparison,
  loading,
  className,
}: MetricTrendChartProps) {
  const gradientId = useId().replace(/:/g, "");
  // The last interval, when it is still under way (today), drops toward zero:
  // it is drawn dashed from the last finished one, so it doesn't read as a fall.
  const last = points.at(-1);
  const unfinished =
    points.length > 1 &&
    last !== undefined &&
    last.value !== null &&
    points.at(-2)?.value !== null &&
    isUnfinishedBucket(last.timestampMs, interval, timeZone, Date.now());
  const rows = useMemo<ChartRow[]>(
    () =>
      points.map((point, index) => {
        const reference = comparison?.points[index];
        const isLast = index === points.length - 1;
        return {
          timestampMs: point.timestampMs,
          value: point.value,
          solidValue: unfinished && isLast ? null : point.value,
          partialValue:
            unfinished && index >= points.length - 2 ? point.value : null,
          ...(comparison
            ? {
                comparisonTimestampMs: reference?.timestampMs,
                comparisonValue: reference?.value ?? null,
              }
            : {}),
        };
      }),
    [comparison, points, unfinished],
  );
  const axisFormatter = useMemo(
    () => createChartAxisDateFormatter(locale, interval, timeZone, "regular"),
    [interval, locale, timeZone],
  );
  const tooltipFormatter = useMemo(
    () => createChartTooltipDateFormatter(locale, interval, timeZone),
    [interval, locale, timeZone],
  );
  const yAxisWidth = useMemo(() => {
    const values = rows.flatMap((row) => [
      row.value ?? 0,
      row.comparisonValue ?? 0,
    ]);
    return calculateChartYAxisWidth(
      [formatValue(axisLabelBound(Math.max(0, ...values)))],
      4,
    );
  }, [formatValue, rows]);

  return (
    <div className="relative">
      <ChartContainer
        className={cn(
          "h-[280px] w-full min-w-0 aspect-auto [&_.recharts-area-area]:transition-[filter] [&_.recharts-area-area]:duration-200",
          loading
            ? "[&_.recharts-area-area]:brightness-50"
            : "[&_.recharts-area-area]:brightness-100",
          className,
        )}
        config={{
          value: { label, color: "var(--color-chart-1)" },
          // The legend names the solid line; the dashed stretch has none.
          solidValue: { label, color: "var(--color-chart-1)" },
          ...(comparison
            ? {
                comparisonValue: {
                  label: comparison.label,
                  color: "var(--color-chart-secondary)",
                  icon: PreviousPeriodKey,
                },
              }
            : {}),
        }}
      >
        <AreaChart
          accessibilityLayer
          data={rows}
          margin={{ left: 0, right: 8, top: 12 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="5%"
                stopColor="var(--color-value)"
                stopOpacity={0.3}
              />
              <stop
                offset="95%"
                stopColor="var(--color-value)"
                stopOpacity={0.02}
              />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="timestampMs"
            tickFormatter={(value) =>
              axisFormatter.format(new Date(Number(value ?? 0)))
            }
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={14}
          />
          <YAxis
            width={yAxisWidth}
            tickFormatter={(value) => formatValue(Number(value))}
            allowDecimals={!wholeNumbers}
            tickLine={false}
            axisLine={false}
            tickMargin={4}
          />
          <ChartTooltip
            cursor={false}
            allowEscapeViewBox={{ x: false, y: true }}
            wrapperStyle={{ zIndex: 20 }}
            content={
              <MetricTrendTooltip
                metricLabel={label}
                comparisonLabel={comparison?.label}
                formatValue={formatValue}
                dateFormatter={tooltipFormatter}
              />
            }
          />
          {comparison ? (
            <Area
              dataKey="comparisonValue"
              type="linear"
              stroke="var(--color-comparisonValue)"
              strokeDasharray="4 3"
              fill="none"
              strokeWidth={1.5}
              dot={isolatedDot(rows, "comparisonValue")}
              activeDot={false}
              isAnimationActive={false}
            />
          ) : null}
          <Area
            dataKey="solidValue"
            type="linear"
            stroke="var(--color-value)"
            fill={`url(#${gradientId})`}
            strokeWidth={2}
            dot={isolatedDot(rows, "value")}
            activeDot={{
              r: 3,
              stroke: "var(--color-value)",
              fill: "var(--color-value)",
            }}
            isAnimationActive={false}
          />
          {unfinished ? (
            <Area
              dataKey="partialValue"
              legendType="none"
              type="linear"
              stroke="var(--color-value)"
              strokeDasharray="4 3"
              fill={`url(#${gradientId})`}
              strokeWidth={2}
              dot={false}
              activeDot={{
                r: 3,
                stroke: "var(--color-value)",
                fill: "var(--color-value)",
              }}
              isAnimationActive={false}
            />
          ) : null}
          {comparison ? (
            <ChartLegend content={<ChartLegendContent className="pt-2" />} />
          ) : null}
        </AreaChart>
      </ChartContainer>
      <div
        aria-hidden={!loading}
        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-muted-foreground"
      >
        {loading ? <Spinner className="size-5" /> : null}
      </div>
    </div>
  );
}
