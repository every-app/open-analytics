import {
  addCalendarDays,
  addCalendarMonths,
  endOfZonedDay,
  resolveReportingTimeZone,
  startOfZonedDay,
  startOfZonedMonth,
  startOfZonedYear,
  timeZoneOffsetMinutes,
  zonedParts,
  zonedTimeToUtcMs,
} from "@/lib/analytics/time-zone";
import {
  analyticsFilterRegistry,
  EMPTY_FILTER_DOCUMENT,
  FilterCodecError,
  type FilterDocument,
  FilterValidationError,
  parseFilterParams,
  serializeFilterParams,
} from "@/lib/filter-contract";

import {
  EMPTY_DASHBOARD_FILTER_DOCUMENT,
  serializeDashboardSearchParams,
} from "./filter-state";
export type RangePreset =
  | "today"
  | "yesterday"
  | "24h"
  | "7d"
  | "30d"
  | "90d"
  | "mtd"
  | "lastMonth"
  | "ytd"
  | "12m"
  | "all"
  | "custom";
export type DashboardInterval = "minute" | "hour" | "day" | "week" | "month";
export interface CustomTimeRange {
  from: number;
  to: number;
}
/**
 * When the data starts, for All time: the first page view's time, of the site
 * or, on All sites, of any of the organization's sites. Null before the first
 * page view, and undefined while not yet known: All time is then today.
 */
export type DataStart = number | null | undefined;
export interface TimeWindow {
  preset: RangePreset;
  from: number;
  to: number;
  interval: DashboardInterval;
  timeZone: string;
}
export const DEFAULT_RANGE_PRESET: RangePreset = "30d";
/** The ranges the date control offers, in its order. */
export const RANGE_PRESETS: readonly RangePreset[] = [
  "today",
  "yesterday",
  "24h",
  "7d",
  "30d",
  "90d",
  "mtd",
  "lastMonth",
  "ytd",
  "12m",
  "all",
  "custom",
] as const;
const INTERVAL_ORDER: readonly DashboardInterval[] = [
  "minute",
  "hour",
  "day",
  "week",
  "month",
] as const;
const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const YEAR_MS = 366 * DAY_MS;
function cacheAlignedPresetNow(now: number): number {
  // Keep rolling preset requests stable for one minute so separate dashboard
  // loads resolve to the same Cache API key without hiding the current minute.
  return Math.floor(now / MINUTE_MS) * MINUTE_MS + MINUTE_MS - 1;
}
function isRangePreset(value: string): value is RangePreset {
  return RANGE_PRESETS.includes(value as RangePreset);
}
function isValidCustomRange(
  value: CustomTimeRange | null | undefined,
): value is CustomTimeRange {
  if (!value) return false;
  return (
    Number.isFinite(value.from) &&
    Number.isFinite(value.to) &&
    value.from >= 0 &&
    value.to >= 0 &&
    value.from < value.to
  );
}
function subtractZonedMonths(
  now: number,
  months: number,
  timeZone: string,
): number {
  const parts = zonedParts(now, timeZone);
  const target = addCalendarMonths(parts, -months);
  return zonedTimeToUtcMs(timeZone, {
    ...parts,
    year: target.year,
    month: target.month,
    day: target.day,
  });
}
function startOfZonedDayDaysAgo(
  now: number,
  days: number,
  timeZone: string,
): number {
  const parts = zonedParts(now, timeZone);
  const target = addCalendarDays(parts, -days);
  return zonedTimeToUtcMs(timeZone, {
    ...parts,
    year: target.year,
    month: target.month,
    day: target.day,
    hour: 0,
    minute: 0,
    second: 0,
    millisecond: 0,
  });
}
function rangeBounds(
  preset: RangePreset,
  now: number,
  timeZone: string,
  customRange: CustomTimeRange | undefined,
  dataStart: DataStart,
): { from: number; to: number } {
  if (preset === "today") {
    return { from: startOfZonedDay(now, timeZone), to: now };
  }
  if (preset === "yesterday") {
    const startToday = startOfZonedDay(now, timeZone);
    const startYesterday = startOfZonedDay(startToday - 1, timeZone);
    return {
      from: startYesterday,
      to: startToday,
    };
  }
  if (preset === "24h") {
    return { from: now - DAY_MS, to: now };
  }
  if (preset === "7d") {
    return { from: startOfZonedDayDaysAgo(now, 7, timeZone), to: now };
  }
  if (preset === "30d") {
    return { from: startOfZonedDayDaysAgo(now, 30, timeZone), to: now };
  }
  if (preset === "90d") {
    return { from: startOfZonedDayDaysAgo(now, 90, timeZone), to: now };
  }
  if (preset === "mtd") {
    return { from: startOfZonedMonth(now, timeZone), to: now };
  }
  if (preset === "lastMonth") {
    const startThisMonth = startOfZonedMonth(now, timeZone);
    return {
      from: startOfZonedMonth(startThisMonth - 1, timeZone),
      to: startThisMonth,
    };
  }
  if (preset === "ytd") {
    return { from: startOfZonedYear(now, timeZone), to: now };
  }
  if (preset === "12m") {
    return {
      from: startOfZonedMonth(subtractZonedMonths(now, 12, timeZone), timeZone),
      to: now,
    };
  }
  if (preset === "all") {
    return {
      from: startOfZonedDay(Math.min(dataStart ?? now, now), timeZone),
      to: now,
    };
  }
  if (preset === "custom" && isValidCustomRange(customRange)) {
    return {
      from: Math.max(0, customRange.from),
      to: Math.max(customRange.from + 1, customRange.to),
    };
  }
  return rangeBounds(DEFAULT_RANGE_PRESET, now, timeZone, undefined, dataStart);
}
function elapsedSpanMs(from: number, to: number): number {
  return Math.max(1, to - from);
}
function calendarSpanMs(
  from: number,
  to: number,
  timeZone?: string | null,
): number {
  const elapsed = elapsedSpanMs(from, to);
  if (!timeZone) return elapsed;
  // Day-based cutoffs compare against wall-clock spans, so a range that crosses
  // a daylight-saving change keeps its nominal calendar length.
  const offsetDelta =
    timeZoneOffsetMinutes(timeZone, to) - timeZoneOffsetMinutes(timeZone, from);
  return Math.max(1, elapsed + offsetDelta * MINUTE_MS);
}
export function resolveRangePreset(
  value: string | null | undefined,
): RangePreset {
  if (!value) return DEFAULT_RANGE_PRESET;
  return isRangePreset(value) ? value : DEFAULT_RANGE_PRESET;
}
export function allowedIntervalsForRange(
  from: number,
  to: number,
  timeZone?: string | null,
): DashboardInterval[] {
  // Intraday cutoffs use elapsed time, so 30 real minutes across a clock change stay 30 minutes;
  // day-based cutoffs use the calendar span so late-evening 7d/90d views keep their hour or day interval.
  const elapsed = elapsedSpanMs(from, to);
  const calendar = calendarSpanMs(from, to, timeZone);
  const allowed = INTERVAL_ORDER.filter((interval) => {
    if (interval === "minute") return elapsed < HOUR_MS + MINUTE_MS;
    if (interval === "hour") return calendar < 8 * DAY_MS;
    if (interval === "day") return calendar < 91 * DAY_MS;
    if (interval === "week") return calendar < YEAR_MS + DAY_MS;
    return true;
  });

  return [...allowed];
}
export function finestIntervalForRange(
  from: number,
  to: number,
  timeZone?: string | null,
): DashboardInterval {
  const elapsed = elapsedSpanMs(from, to);
  if (elapsed <= HOUR_MS) return "minute";
  if (elapsed <= DAY_MS) return "hour";
  const calendar = calendarSpanMs(from, to, timeZone);
  if (calendar < 91 * DAY_MS) return "day";
  return "month";
}
export function clampIntervalForRange(
  interval: DashboardInterval | null | undefined,
  from: number,
  to: number,
  timeZone?: string | null,
): DashboardInterval {
  if (!interval) return finestIntervalForRange(from, to, timeZone);
  const allowed = allowedIntervalsForRange(from, to, timeZone);
  if (allowed.includes(interval)) return interval;
  return finestIntervalForRange(from, to, timeZone);
}
export function resolveTimeWindow(
  range: string | null | undefined,
  now = Date.now(),
  options?: {
    customRange?: CustomTimeRange;
    interval?: DashboardInterval | null;
    timeZone?: string | null;
    dataStart?: DataStart;
  },
): TimeWindow {
  const preset = resolveRangePreset(range);
  const timeZone = resolveReportingTimeZone(options?.timeZone);
  const bounds = rangeBounds(
    preset,
    preset === "custom" && isValidCustomRange(options?.customRange)
      ? now
      : cacheAlignedPresetNow(now),
    timeZone,
    options?.customRange,
    options?.dataStart,
  );
  const interval = clampIntervalForRange(
    options?.interval,
    bounds.from,
    bounds.to,
    timeZone,
  );
  return {
    preset,
    from: bounds.from,
    to: bounds.to,
    interval,
    timeZone,
  };
}
/**
 * The filters in a dashboard address, or none when they don't parse: a link
 * saved before a filter field or grammar was removed opens the dashboard
 * unfiltered instead of breaking it.
 */
export function parseFilterDocumentFromSearchParams(
  searchParams: URLSearchParams,
): FilterDocument {
  try {
    return parseFilterParams(searchParams, analyticsFilterRegistry);
  } catch (error) {
    if (
      error instanceof FilterCodecError ||
      error instanceof FilterValidationError
    ) {
      return EMPTY_DASHBOARD_FILTER_DOCUMENT;
    }
    throw error;
  }
}
export function withRangeAndFilters(
  pathname: string,
  range: RangePreset,
  filters?: FilterDocument,
): string {
  const params = serializeFilterParams(
    filters ?? EMPTY_FILTER_DOCUMENT,
    analyticsFilterRegistry,
  );
  params.set("range", range);
  return `${pathname}?${serializeDashboardSearchParams(params)}`;
}
export function normalizeCustomDateRange(
  range: { from?: Date; to?: Date } | null | undefined,
  timeZone?: string | null,
): CustomTimeRange | null {
  if (!range?.from || !range?.to) return null;
  const resolvedTimeZone = resolveReportingTimeZone(timeZone);
  const from = zonedTimeToUtcMs(resolvedTimeZone, {
    year: range.from.getFullYear(),
    month: range.from.getMonth() + 1,
    day: range.from.getDate(),
    hour: 0,
    minute: 0,
    second: 0,
    millisecond: 0,
  });
  const toInclusive = endOfZonedDay(
    zonedTimeToUtcMs(resolvedTimeZone, {
      year: range.to.getFullYear(),
      month: range.to.getMonth() + 1,
      day: range.to.getDate(),
      hour: 12,
      minute: 0,
      second: 0,
      millisecond: 0,
    }),
    resolvedTimeZone,
  );
  if (
    !Number.isFinite(from) ||
    !Number.isFinite(toInclusive) ||
    from >= toInclusive
  )
    return null;
  return { from, to: toInclusive + 1 };
}
