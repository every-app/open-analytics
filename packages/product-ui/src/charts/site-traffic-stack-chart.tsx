import {
  memo,
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AutoTransition } from "@insightflare/ui/auto-transition";
import {
  calculateChartYAxisWidth,
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipIndicator,
  createChartNumberFormatter,
} from "@insightflare/ui/chart";
import { Spinner } from "@insightflare/ui/spinner";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { cn } from "../utils/cn";
import { intlLocale, numberFormat } from "./chart-format";
import { formatI18nTemplate } from "./chart-format";
import {
  type ChartAxisDateFormat,
  type ChartDateFormatter,
  createChartAxisDateFormatter,
  createChartTooltipDateFormatter,
} from "./chart-time";
import { addZonedInterval, startOfZonedInterval } from "./time-zone";
import { safeChartCount } from "./traffic-chart-data";
import type {
  ChartLocale as Locale,
  DashboardInterval,
  SiteTrafficChartMessages as AppMessages,
} from "./types";
export interface SiteTrafficStackChartProps {
  data?: ReadonlyArray<{
    timestampMs: number;
    sites: ReadonlyArray<{
      siteId: string;
      views: number;
      visitors: number;
    }>;
  }>;
  sites: Array<{
    id: string;
    name: string;
  }>;
  from: number;
  to: number;
  locale: Locale;
  timeZone: string;
  interval: DashboardInterval;
  viewsLabel: string;
  visitorsLabel: string;
  messages: AppMessages;
  axisDateFormat?: ChartAxisDateFormat;
  loading?: boolean;
  className?: string;
}
interface SiteTrafficSeriesItem {
  siteId: string;
  siteName: string;
  visitorsKey: string;
  viewsKey: string;
  visitorsColor: string;
  viewsColor: string;
}
/** Four or five round steps from 0 to just above `max` (1, 2, 2.5 or 5 × 10ⁿ). */
function niceAxis(max: number): { top: number; ticks: number[] } {
  if (!(max > 0)) return { top: 4, ticks: [0, 1, 2, 3, 4] };
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * power).find((m) => m >= rough) ??
    10 * power;
  const whole = Math.max(1, Math.round(step));
  const top = Math.ceil(max / whole) * whole;
  const ticks: number[] = [];
  for (let value = 0; value <= top; value += whole) ticks.push(value);
  return { top, ticks };
}

type SiteTrafficChartRow = Record<string, number> & {
  timestampMs: number;
};
const MAX_INITIAL_CHART_POINTS = 2_000;
const BAR_LAYER_FADE_DURATION_MS = 200;
const BAR_LAYER_FADE_FALLBACK_DELAY_MS = BAR_LAYER_FADE_DURATION_MS + 100;
function createZeroValueChartData(
  from: number,
  to: number,
  interval: DashboardInterval,
  timeZone: string,
  series: readonly SiteTrafficSeriesItem[],
): SiteTrafficChartRow[] {
  const start = startOfZonedInterval(from, interval, timeZone);
  const end = startOfZonedInterval(to, interval, timeZone);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
    return [];
  }

  const rows: SiteTrafficChartRow[] = [];
  let timestampMs = start;
  for (
    let index = 0;
    index < MAX_INITIAL_CHART_POINTS && timestampMs <= end;
    index += 1
  ) {
    const row: SiteTrafficChartRow = { timestampMs };
    for (const item of series) {
      row[item.visitorsKey] = 0;
      row[item.viewsKey] = 0;
    }
    rows.push(row);

    const nextTimestampMs = addZonedInterval(timestampMs, interval, timeZone);
    if (!Number.isFinite(nextTimestampMs) || nextTimestampMs <= timestampMs) {
      break;
    }
    timestampMs = nextTimestampMs;
  }

  return rows;
}
function createChartData(
  data: NonNullable<SiteTrafficStackChartProps["data"]>,
  series: readonly SiteTrafficSeriesItem[],
): SiteTrafficChartRow[] {
  return data.map((point) => {
    const bySite = new Map(
      point.sites.map((sitePoint) => [
        sitePoint.siteId,
        {
          views: safeChartCount(sitePoint.views),
          visitors: safeChartCount(sitePoint.visitors),
        },
      ]),
    );
    const row: SiteTrafficChartRow = { timestampMs: point.timestampMs };

    for (const item of series) {
      const values = bySite.get(item.siteId);
      row[item.visitorsKey] = values?.visitors ?? 0;
      row[item.viewsKey] = values?.views ?? 0;
    }
    return row;
  });
}
/**
 * One colour per site, by its place in the list: Optic's categorical slots
 * (validated for colour-blind readers, see analytics.css), in fixed order and
 * never cycled. A ninth site and later share the neutral rest colour. Each
 * day's visitors bar stands left of its views bar in the same colour, as on
 * main: a fainter shade for visitors fell under 3:1 on the flat panel, and
 * the shorter bar of a pair is always visitors.
 */
const SITE_SLOTS = 8;
function buildSiteColorPairs(
  count: number,
): Array<{ views: string; visitors: string }> {
  return Array.from({ length: Math.max(count, 0) }, (_, index) => {
    const color =
      index < SITE_SLOTS ? `var(--o-cat-${index + 1})` : "var(--o-cat-rest)";
    return {
      views: color,
      visitors: color,
    };
  });
}
function SiteTrafficStackTooltip({
  active,
  payload,
  series,
  dateFormatter,
  viewsLabel,
  visitorsLabel,
  activeSiteIds,
  locale,
  messages,
}: {
  active?: boolean;
  payload?: Array<{ payload?: Record<string, unknown> }>;
  series: SiteTrafficSeriesItem[];
  dateFormatter: ChartDateFormatter;
  viewsLabel: string;
  visitorsLabel: string;
  activeSiteIds: string[];
  locale: Locale;
  messages: AppMessages;
}) {
  if (!active || !payload?.length) return null;

  const row = payload[0]?.payload;
  if (!row) return null;

  const timestamp = Number(row.timestampMs ?? 0);
  const activeSiteIdSet = new Set(activeSiteIds);
  const hasActiveSites = activeSiteIds.length > 0;

  const activeSeries = series.filter(
    (item) => !hasActiveSites || activeSiteIdSet.has(item.siteId),
  );

  let totalViews = 0;
  let totalVisitors = 0;

  for (const item of activeSeries) {
    totalViews += safeChartCount(Number(row[item.viewsKey] ?? 0));
    totalVisitors += safeChartCount(Number(row[item.visitorsKey] ?? 0));
  }

  return (
    <div className="grid min-w-[200px] items-start gap-1.5 rounded-lg border border-border bg-popover px-2.5 text-popover-foreground py-2 text-xs shadow-xl">
      <div className="font-medium text-foreground">
        {dateFormatter.format(new Date(timestamp))}
      </div>
      <div className="grid gap-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <ChartTooltipIndicator color="var(--color-primary)" />
            <span className="text-muted-foreground">{viewsLabel}</span>
          </div>
          <span className="font-semibold tabular-nums text-foreground">
            {numberFormat(locale, totalViews)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <ChartTooltipIndicator color="var(--color-chart-1)" />
            <span className="text-muted-foreground">{visitorsLabel}</span>
          </div>
          <span className="font-semibold tabular-nums text-foreground">
            {numberFormat(locale, totalVisitors)}
          </span>
        </div>
      </div>
      {hasActiveSites ? (
        <div className="border-t border-border/30 pt-1 text-[10px] text-muted-foreground">
          {formatI18nTemplate(messages.common.sitesFiltered, {
            active: activeSiteIdSet.size,
            total: series.length,
          })}
        </div>
      ) : null}
    </div>
  );
}
function useBarLayerTransition(
  chartData: SiteTrafficChartRow[],
  transitionKey: string,
): {
  displayedChartData: SiteTrafficChartRow[];
  barsVisible: boolean;
  onBarLayerTransitionEnd: (
    target: EventTarget | null,
    propertyName: string,
  ) => void;
} {
  const previousKeyRef = useRef<string | null>(null);
  const pendingChartDataRef = useRef(chartData);
  const isFadingOutRef = useRef(false);
  const fadeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealFrameRef = useRef<number | null>(null);
  const [barsVisible, setBarsVisible] = useState(true);
  const [displayedChartData, setDisplayedChartData] = useState(chartData);

  const clearScheduledTransition = useCallback(() => {
    if (fadeTimeoutRef.current !== null) {
      clearTimeout(fadeTimeoutRef.current);
      fadeTimeoutRef.current = null;
    }
    if (revealFrameRef.current !== null) {
      cancelAnimationFrame(revealFrameRef.current);
      revealFrameRef.current = null;
    }
  }, []);

  const revealPendingData = useCallback(() => {
    if (!isFadingOutRef.current) return;

    clearScheduledTransition();
    isFadingOutRef.current = false;
    setDisplayedChartData(pendingChartDataRef.current);
    revealFrameRef.current = requestAnimationFrame(() => {
      setBarsVisible(true);
      revealFrameRef.current = null;
    });
  }, [clearScheduledTransition]);

  const onBarLayerTransitionEnd = useCallback(
    (target: EventTarget | null, propertyName: string) => {
      if (
        !isFadingOutRef.current ||
        propertyName !== "opacity" ||
        !(target instanceof Element) ||
        !target.classList.contains("recharts-bar-rectangles")
      ) {
        return;
      }

      // `transitionend` fires only after opacity has reached zero. The first
      // bar layer is sufficient because every layer uses the same transition.
      revealPendingData();
    },
    [revealPendingData],
  );

  useLayoutEffect(() => {
    const previousKey = previousKeyRef.current;
    previousKeyRef.current = transitionKey;
    pendingChartDataRef.current = chartData;
    if (previousKey === null) return;
    if (previousKey === transitionKey) {
      if (!isFadingOutRef.current) {
        setDisplayedChartData(chartData);
      }
      return;
    }

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion) {
      clearScheduledTransition();
      isFadingOutRef.current = false;
      setDisplayedChartData(chartData);
      setBarsVisible(true);
      return;
    }

    // Keep the existing chart data visible while its bar layers fade out.
    // The new data is applied only after the outgoing layers are transparent.
    clearScheduledTransition();
    isFadingOutRef.current = true;
    setBarsVisible(false);
    fadeTimeoutRef.current = setTimeout(() => {
      // Zero-height bars do not emit transition events; do not leave the
      // chart hidden if the browser has no rectangle layer to animate.
      revealPendingData();
    }, BAR_LAYER_FADE_FALLBACK_DELAY_MS);

    return () => {
      clearScheduledTransition();
    };
  }, [chartData, clearScheduledTransition, revealPendingData, transitionKey]);

  return { displayedChartData, barsVisible, onBarLayerTransitionEnd };
}
const SiteTrafficStackPlot = memo(function SiteTrafficStackPlot({
  chartData,
  config,
  series,
  activeSiteIds,
  className,
  tickFormatter,
  tooltipFormatter,
  viewsLabel,
  visitorsLabel,
  locale,
  messages,
  loading = false,
  barsVisible,
  onBarLayerTransitionEnd,
  onHoverPoint,
}: {
  chartData: SiteTrafficChartRow[];
  config: ChartConfig;
  series: SiteTrafficSeriesItem[];
  activeSiteIds: string[];
  className?: string;
  tickFormatter: ChartDateFormatter;
  tooltipFormatter: ChartDateFormatter;
  viewsLabel: string;
  visitorsLabel: string;
  locale: Locale;
  messages: AppMessages;
  loading: boolean;
  barsVisible: boolean;
  onBarLayerTransitionEnd: (
    target: EventTarget | null,
    propertyName: string,
  ) => void;
  onHoverPoint: (point: SiteTrafficChartRow | null) => void;
}) {
  const [hasChartSize, setHasChartSize] = useState(false);
  const chartRootRef = useRef<HTMLDivElement>(null);
  const handleChartResize = useCallback((width: number, height: number) => {
    if (width <= 0 || height <= 0) return;
    setHasChartSize(true);
  }, []);
  const yAxisNumberFormatter = useMemo(
    () => createChartNumberFormatter(intlLocale(locale)),
    [locale],
  );
  // The axis is fitted to the tallest stack with round steps, so every label
  // sits on its gridline (recharts' own ticks left the top one off its line).
  const yAxisScale = useMemo(() => {
    let max = 0;
    for (const row of chartData) {
      let views = 0;
      let visitors = 0;
      for (const item of series) {
        views += safeChartCount(Number(row[item.viewsKey] ?? 0));
        visitors += safeChartCount(Number(row[item.visitorsKey] ?? 0));
      }
      max = Math.max(max, views, visitors);
    }
    return niceAxis(max);
  }, [chartData, series]);

  const yAxisWidth = useMemo(() => {
    const labels = chartData.map((row) => {
      let views = 0;
      let visitors = 0;

      for (const item of series) {
        views += safeChartCount(Number(row[item.viewsKey] ?? 0));
        visitors += safeChartCount(Number(row[item.visitorsKey] ?? 0));
      }

      return yAxisNumberFormatter.format(Math.max(views, visitors));
    });

    return calculateChartYAxisWidth(labels, 4);
  }, [chartData, series, yAxisNumberFormatter]);

  useLayoutEffect(() => {
    const root = chartRootRef.current;
    if (!root) return;

    const activeSiteIdSet = new Set(activeSiteIds);
    const hasActiveSites = activeSiteIds.length > 0;
    for (const [index, item] of series.entries()) {
      const opacity =
        !hasActiveSites || activeSiteIdSet.has(item.siteId) ? "1" : "0.28";
      const groups = root.querySelectorAll<SVGGElement>(
        `.site-traffic-series-${index}`,
      );
      for (const group of Array.from(groups)) {
        group.style.opacity = opacity;
      }
    }
  }, [activeSiteIds, chartData, series]);

  return (
    <div ref={chartRootRef} className="relative">
      <ChartContainer
        className={cn(
          "h-[320px] w-full aspect-auto transition-opacity duration-200 [&_.recharts-bar-rectangles]:transition-[filter,opacity] [&_.recharts-bar-rectangles]:duration-200 [&_.site-traffic-series]:transition-opacity [&_.site-traffic-series]:duration-200 motion-reduce:[&_.recharts-bar-rectangles]:transition-none motion-reduce:[&_.site-traffic-series]:transition-none",
          hasChartSize ? "opacity-100" : "opacity-0",
          loading
            ? "[&_.recharts-bar-rectangles]:brightness-50"
            : "[&_.recharts-bar-rectangles]:brightness-100",
          barsVisible
            ? "[&_.recharts-bar-rectangles]:opacity-100"
            : "[&_.recharts-bar-rectangles]:opacity-0",
          className,
        )}
        config={config}
        onChartResize={handleChartResize}
        onTransitionEnd={(event) =>
          onBarLayerTransitionEnd(event.target, event.propertyName)
        }
      >
        <BarChart
          data={chartData}
          margin={{ left: 0, right: 8, top: 8 }}
          barCategoryGap="12%"
          barGap={2}
          onMouseMove={(state) => {
            if (
              state &&
              state.activePayload &&
              state.activePayload.length > 0
            ) {
              const activePoint = state.activePayload[0].payload as
                SiteTrafficChartRow | undefined;
              onHoverPoint(activePoint ?? null);
            } else {
              onHoverPoint(null);
            }
          }}
          onMouseLeave={() => {
            onHoverPoint(null);
          }}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="timestampMs"
            tickFormatter={(value) =>
              tickFormatter.format(new Date(Number(value ?? 0)))
            }
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={14}
          />
          <YAxis
            width={yAxisWidth}
            domain={[0, yAxisScale.top]}
            ticks={yAxisScale.ticks}
            tickFormatter={(value) =>
              yAxisNumberFormatter.format(Number(value ?? 0))
            }
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tickMargin={4}
          />
          <ChartTooltip
            allowEscapeViewBox={{ x: false, y: true }}
            wrapperStyle={{ zIndex: 20 }}
            content={
              <SiteTrafficStackTooltip
                series={series}
                dateFormatter={tooltipFormatter}
                viewsLabel={viewsLabel}
                visitorsLabel={visitorsLabel}
                activeSiteIds={activeSiteIds}
                locale={locale}
                messages={messages}
              />
            }
          />
          {series.map((item, index) => (
            <Bar
              key={item.visitorsKey}
              dataKey={item.visitorsKey}
              stackId="visitors"
              fill={`var(--color-${item.visitorsKey})`}
              className={`site-traffic-series site-traffic-series-${index}`}
              radius={0}
              isAnimationActive={false}
            />
          ))}
          {series.map((item, index) => (
            <Bar
              key={item.viewsKey}
              dataKey={item.viewsKey}
              stackId="views"
              fill={`var(--color-${item.viewsKey})`}
              className={`site-traffic-series site-traffic-series-${index}`}
              radius={0}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartContainer>
      <AutoTransition
        initial={false}
        aria-hidden={!loading && hasChartSize}
        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-muted-foreground"
        transitionKey={loading || !hasChartSize ? "loading" : "ready"}
        duration={0.2}
        presenceMode="sync"
      >
        {loading || !hasChartSize ? (
          <Spinner key="chart-loading-indicator" className="size-5" />
        ) : null}
      </AutoTransition>
    </div>
  );
});
export const SiteTrafficStackChart = memo(function SiteTrafficStackChart({
  data,
  sites,
  from,
  to,
  locale,
  timeZone,
  interval,
  viewsLabel,
  visitorsLabel,
  messages,
  axisDateFormat = "regular",
  loading = false,
  className,
}: SiteTrafficStackChartProps) {
  const cachedSiteOrderRef = useRef<string[] | null>(null);
  const [activeSiteIds, setActiveSiteIds] = useState<string[]>([]);
  const [hoveredPoint, setHoveredPoint] = useState<SiteTrafficChartRow | null>(
    null,
  );
  const hoveredTimestampRef = useRef<number | null>(null);

  if (!cachedSiteOrderRef.current && sites.length > 0) {
    cachedSiteOrderRef.current = sites.map((site) => site.id);
  } else if (cachedSiteOrderRef.current && sites.length > 0) {
    const knownIds = new Set(cachedSiteOrderRef.current);
    for (const site of sites) {
      if (!knownIds.has(site.id)) {
        cachedSiteOrderRef.current.push(site.id);
        knownIds.add(site.id);
      }
    }
  }

  const orderedSites = useMemo(() => {
    const cachedOrder = cachedSiteOrderRef.current;
    if (!cachedOrder || sites.length < 2) {
      return sites;
    }

    const siteById = new Map(sites.map((site) => [site.id, site]));
    const nextSites: SiteTrafficStackChartProps["sites"] = [];

    for (const siteId of cachedOrder) {
      const site = siteById.get(siteId);
      if (site) {
        nextSites.push(site);
        siteById.delete(siteId);
      }
    }

    for (const site of siteById.values()) {
      nextSites.push(site);
    }

    return nextSites;
  }, [sites]);

  const { series, config } = useMemo(() => {
    const pairs = buildSiteColorPairs(orderedSites.length);
    const nextSeries: SiteTrafficSeriesItem[] = orderedSites.map(
      (site, index) => {
        const colors = pairs[index] ?? {
          views: "var(--o-cat-rest)",
          visitors: "var(--o-cat-rest)",
        };
        return {
          siteId: site.id,
          siteName: site.name,
          visitorsKey: `site${index}Visitors`,
          viewsKey: `site${index}Views`,
          visitorsColor: colors.visitors,
          viewsColor: colors.views,
        };
      },
    );

    const nextConfig: ChartConfig = {};
    for (const item of nextSeries) {
      nextConfig[item.visitorsKey] = {
        label: `${item.siteName} · ${visitorsLabel}`,
        color: item.visitorsColor,
      };
      nextConfig[item.viewsKey] = {
        label: `${item.siteName} · ${viewsLabel}`,
        color: item.viewsColor,
      };
    }

    return {
      series: nextSeries,
      config: nextConfig,
    };
  }, [orderedSites, viewsLabel, visitorsLabel]);

  useEffect(() => {
    const validSiteIds = new Set(series.map((item) => item.siteId));
    setActiveSiteIds((current) => {
      if (current.length === 0) return current;
      const next = current.filter((siteId) => validSiteIds.has(siteId));
      return next.length === current.length ? current : next;
    });
  }, [series]);

  const activeSiteIdSet = useMemo(
    () => new Set(activeSiteIds),
    [activeSiteIds],
  );
  const hasActiveSites = activeSiteIds.length > 0;

  const chartData = useMemo(
    () =>
      data
        ? createChartData(data, series)
        : createZeroValueChartData(from, to, interval, timeZone, series),
    [data, from, to, interval, timeZone, series],
  );
  const legendKey = useMemo(
    () => series.map((item) => item.siteId).join("|"),
    [series],
  );
  const barTransitionKey = useMemo(() => {
    const firstTimestamp = chartData[0]?.timestampMs ?? 0;
    const lastTimestamp = chartData[chartData.length - 1]?.timestampMs ?? 0;
    return `${data ? "data" : "initial"}:${interval}:${legendKey}:${chartData.length}:${firstTimestamp}:${lastTimestamp}`;
  }, [data, interval, legendKey, chartData]);
  const { displayedChartData, barsVisible, onBarLayerTransitionEnd } =
    useBarLayerTransition(chartData, barTransitionKey);

  const totals = useMemo(() => {
    const map = new Map<string, { views: number; visitors: number }>();
    for (const item of series) {
      let viewsSum = 0;
      let visitorsSum = 0;
      for (const row of displayedChartData) {
        viewsSum += row[item.viewsKey] ?? 0;
        visitorsSum += row[item.visitorsKey] ?? 0;
      }
      map.set(item.siteId, { views: viewsSum, visitors: visitorsSum });
    }
    return map;
  }, [displayedChartData, series]);

  const getSiteValues = (siteId: string, item: (typeof series)[number]) => {
    if (hoveredPoint) {
      const views = hoveredPoint[item.viewsKey] ?? 0;
      const visitors = hoveredPoint[item.visitorsKey] ?? 0;
      return { views, visitors };
    }
    return totals.get(siteId) ?? { views: 0, visitors: 0 };
  };
  const handleHoverPoint = useCallback((point: SiteTrafficChartRow | null) => {
    const nextTimestamp =
      point && Number.isFinite(point.timestampMs) ? point.timestampMs : null;
    if (hoveredTimestampRef.current === nextTimestamp) return;
    hoveredTimestampRef.current = nextTimestamp;
    setHoveredPoint(point);
  }, []);
  const handleToggleSite = useCallback((siteId: string) => {
    startTransition(() => {
      setActiveSiteIds((current) =>
        current.includes(siteId)
          ? current.filter((currentSiteId) => currentSiteId !== siteId)
          : [...current, siteId],
      );
    });
  }, []);

  useEffect(() => {
    hoveredTimestampRef.current = null;
    setHoveredPoint((current) => (current === null ? current : null));
  }, [displayedChartData]);

  const tickFormatter = useMemo(
    () =>
      createChartAxisDateFormatter(locale, interval, timeZone, axisDateFormat),
    [locale, interval, timeZone, axisDateFormat],
  );
  const tooltipFormatter = useMemo(
    () => createChartTooltipDateFormatter(locale, interval, timeZone),
    [locale, interval, timeZone],
  );
  return (
    <div className="space-y-4">
      <SiteTrafficStackPlot
        chartData={displayedChartData}
        config={config}
        series={series}
        activeSiteIds={activeSiteIds}
        className={className}
        tickFormatter={tickFormatter}
        tooltipFormatter={tooltipFormatter}
        viewsLabel={viewsLabel}
        visitorsLabel={visitorsLabel}
        locale={locale}
        messages={messages}
        loading={loading}
        barsVisible={barsVisible}
        onBarLayerTransitionEnd={onBarLayerTransitionEnd}
        onHoverPoint={handleHoverPoint}
      />

      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-muted-foreground">
            <AutoTransition>
              {hoveredPoint ? (
                <span className="text-foreground tabular-nums">
                  {tooltipFormatter.format(
                    new Date(Number(hoveredPoint.timestampMs)),
                  )}
                </span>
              ) : (
                messages.common.cumulativeTraffic
              )}
            </AutoTransition>
          </span>
          {/* Names the figures beside each site: views, then visitors. */}
          <span className="text-muted-foreground">
            {viewsLabel} / {visitorsLabel}
          </span>
        </div>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-x-6 gap-y-0.5">
          {series.map((item) => {
            const { views, visitors } = getSiteValues(item.siteId, item);
            return (
              <button
                key={item.siteId}
                type="button"
                aria-pressed={activeSiteIdSet.has(item.siteId)}
                onClick={() => handleToggleSite(item.siteId)}
                className={cn(
                  "-mx-2.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2.5 py-1 text-left border-0 bg-transparent cursor-pointer transition-[opacity,background-color] hover:bg-[var(--o-hover)] focus-visible:outline-2 focus-visible:outline-[var(--o-focus)]",
                  hasActiveSites && !activeSiteIdSet.has(item.siteId)
                    ? "opacity-40"
                    : "opacity-100",
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-[2px]"
                    style={{ backgroundColor: item.viewsColor }}
                  />
                  <span
                    className={cn(
                      "truncate font-medium text-xs",
                      activeSiteIdSet.has(item.siteId)
                        ? "text-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {item.siteName}
                  </span>
                </div>
                <AutoTransition>
                  <div
                    className="flex shrink-0 items-baseline gap-1.5 text-xs"
                    key={`${views}/${visitors}`}
                  >
                    <span className="tabular-nums text-foreground font-semibold">
                      {numberFormat(locale, views)}
                    </span>
                    <span className="text-[10px] text-muted-foreground font-light">
                      /
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {numberFormat(locale, visitors)}
                    </span>
                  </div>
                </AutoTransition>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});
