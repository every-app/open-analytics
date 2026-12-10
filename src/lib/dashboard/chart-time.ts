import { intlLocale } from "@/lib/dashboard/format";
import type { DashboardInterval } from "@/lib/dashboard/query-state";
import type { Locale } from "@/lib/i18n/config";

export type ChartAxisDateFormat = "compact" | "regular" | "time";

/** What a chart needs of a date format: an Intl.DateTimeFormat fits. */
export interface ChartDateFormatter {
  format(date?: Date | number): string;
  formatToParts(date?: Date | number): Intl.DateTimeFormatPart[];
}

/**
 * OpenSEO's date style: "Nov 9", and "Nov 9, 2025" when the date isn't in
 * this year (in the reporting time zone).
 */
function yearWhenNotThisYear(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): ChartDateFormatter {
  const { timeZone } = options;
  const year = new Intl.DateTimeFormat("en", { timeZone, year: "numeric" });
  const thisYear = year.format(new Date());
  const without = new Intl.DateTimeFormat(locale, options);
  const withYear = new Intl.DateTimeFormat(locale, {
    ...options,
    year: "numeric",
  });
  const pick = (date?: Date | number) =>
    year.format(date ?? new Date()) === thisYear ? without : withYear;
  return {
    format: (date) => pick(date).format(date),
    formatToParts: (date) => pick(date).formatToParts(date),
  };
}

export function createChartAxisDateFormatter(
  locale: Locale,
  interval: DashboardInterval,
  timeZone: string,
  format: ChartAxisDateFormat = "compact",
): ChartDateFormatter {
  const resolvedLocale = intlLocale(locale);
  if (format === "time") {
    return new Intl.DateTimeFormat(resolvedLocale, {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  // Compact and regular read the same: "Nov 9", "Nov 9, 14:00", "Nov".
  if (interval === "minute" || interval === "hour") {
    return yearWhenNotThisYear(resolvedLocale, {
      timeZone,
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  if (interval === "month") {
    return yearWhenNotThisYear(resolvedLocale, { timeZone, month: "short" });
  }
  return yearWhenNotThisYear(resolvedLocale, {
    timeZone,
    month: "short",
    day: "numeric",
  });
}

export function createChartTooltipDateFormatter(
  locale: Locale,
  interval: DashboardInterval,
  timeZone: string,
): ChartDateFormatter {
  const intraday = interval === "minute" || interval === "hour";
  return yearWhenNotThisYear(intlLocale(locale), {
    timeZone,
    month: "short",
    day: "numeric",
    ...(intraday ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}
