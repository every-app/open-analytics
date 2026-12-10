import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  type ChartDateFormatter,
  createChartAxisDateFormatter,
  createChartTooltipDateFormatter,
} from "@/lib/dashboard/chart-time";

describe("chart time formatters", () => {
  const timestampMs = Date.UTC(2026, 7, 19, 4, 5);
  const lastYearMs = Date.UTC(2025, 11, 30, 12);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 11, 8, 12));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function partTypes(
    formatter: ChartDateFormatter,
    at = timestampMs,
  ): Set<string> {
    return new Set(
      formatter.formatToParts(new Date(at)).map((part) => part.type),
    );
  }

  it("formats intraday axis labels in the reporting timezone", () => {
    const formatter = createChartAxisDateFormatter(
      "en",
      "hour",
      "Asia/Shanghai",
    );

    expect(formatter.formatToParts(new Date(timestampMs))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "month", value: "Aug" }),
        expect.objectContaining({ type: "day", value: "19" }),
        expect.objectContaining({ type: "hour", value: "12" }),
        expect.objectContaining({ type: "minute", value: "05" }),
      ]),
    );
  });

  it("writes days as OpenSEO does: Nov 9, with the year only when it isn't this year", () => {
    const axis = createChartAxisDateFormatter("en", "day", "UTC");
    const tooltip = createChartTooltipDateFormatter("en", "day", "UTC");

    expect(axis.format(new Date(timestampMs))).toBe("Aug 19");
    expect(tooltip.format(new Date(timestampMs))).toBe("Aug 19");
    expect(axis.format(new Date(lastYearMs))).toBe("Dec 30, 2025");
    expect(tooltip.format(new Date(lastYearMs))).toBe("Dec 30, 2025");
  });

  it("reads the year in the reporting time zone", () => {
    // 2025-12-31 20:00 UTC is already 2026 in Tokyo.
    const newYearsEve = Date.UTC(2025, 11, 31, 20);
    expect(
      createChartAxisDateFormatter("en", "day", "Asia/Tokyo").format(
        new Date(newYearsEve),
      ),
    ).toBe("Jan 1");
  });

  it("formats time-only axis labels", () => {
    expect(
      partTypes(createChartAxisDateFormatter("en", "day", "UTC", "time")),
    ).toEqual(new Set(["hour", "minute", "dayPeriod", "literal"]));
  });

  it("reads the same in compact and regular formats", () => {
    for (const format of ["compact", "regular"] as const) {
      for (const interval of ["minute", "hour"] as const) {
        expect(
          partTypes(
            createChartAxisDateFormatter("en", interval, "UTC", format),
          ),
        ).toEqual(
          new Set(["month", "day", "hour", "minute", "dayPeriod", "literal"]),
        );
      }
      for (const interval of ["day", "week"] as const) {
        expect(
          partTypes(
            createChartAxisDateFormatter("en", interval, "UTC", format),
          ),
        ).toEqual(new Set(["month", "day", "literal"]));
      }
      expect(
        partTypes(createChartAxisDateFormatter("en", "month", "UTC", format)),
      ).toEqual(new Set(["month"]));
      expect(
        partTypes(
          createChartAxisDateFormatter("en", "month", "UTC", format),
          lastYearMs,
        ),
      ).toEqual(new Set(["year", "month", "literal"]));
    }
  });

  it("includes time in intraday tooltip formats", () => {
    for (const interval of ["minute", "hour"] as const) {
      expect(
        partTypes(createChartTooltipDateFormatter("en", interval, "UTC")),
      ).toEqual(
        new Set(["month", "day", "hour", "minute", "dayPeriod", "literal"]),
      );
    }
    for (const interval of ["week", "month"] as const) {
      expect(
        partTypes(createChartTooltipDateFormatter("en", interval, "UTC")),
      ).toEqual(new Set(["month", "day", "literal"]));
    }
  });
});
