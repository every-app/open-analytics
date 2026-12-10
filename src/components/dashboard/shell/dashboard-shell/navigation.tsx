import { useCallback } from "react";
import {
  type Icon,
  PulseIcon,
  SquaresFourIcon,
  TargetIcon,
} from "@phosphor-icons/react";

import { useLiveSearchParams } from "@/lib/dashboard/client/history";
import { serializeDashboardSearchParams } from "@/lib/dashboard/filter-state";
import type { AppMessages } from "@/lib/i18n/messages";

export interface SidebarSite {
  id: string;
  slug: string;
  name: string;
  domain: string;
  iconPath?: string;
}

/** A site's report pages, by the key their path ends in ("" for Overview). */
export type SiteNavKey = "overview" | "realtime" | "funnels" | "settings";

/**
 * The sidebar's site pages, in order. Site settings opens from the site
 * switcher's menu, as a project's settings do in OpenSEO; the live count on
 * the Overview opens Real-time too.
 */
export const SITE_NAV_ITEMS = [
  "overview",
  "realtime",
  "funnels",
] as const satisfies readonly SiteNavKey[];

export type SiteNavItem = (typeof SITE_NAV_ITEMS)[number];

const SITE_NAV_ITEM_ICONS: Record<SiteNavItem, Icon> = {
  overview: SquaresFourIcon,
  realtime: PulseIcon,
  funnels: TargetIcon,
};

export function siteNavItemIcon(item: SiteNavItem): Icon {
  return SITE_NAV_ITEM_ICONS[item];
}

export function siteNavLabel(key: SiteNavKey, messages: AppMessages): string {
  return messages.navigation[key];
}

// Every site page, including settings (reached from the switcher's menu).
const SITE_NAV_KEYS = new Set<string>([...SITE_NAV_ITEMS, "settings"]);

export function isSiteNavKey(value: string): value is SiteNavKey {
  return SITE_NAV_KEYS.has(value);
}

export interface ShellRouteState {
  /** The site in the path, when on one of its pages. */
  siteSlug?: string;
  /** The site page ("overview" at the site's root). */
  siteSection?: SiteNavKey;
  /** The organization's page otherwise: all sites, the inbox or settings. */
  orgPage?: "all-sites" | "inbox" | "settings";
  /** The page reads the range and filters, so the shell shows their controls. */
  usesDateRange: boolean;
}

/** Where the shell is, from the path. */
export function parseShellRouteState(pathname: string): ShellRouteState {
  const segments = pathname.split("/").filter((segment) => segment.length > 0);

  if (segments[0] === "sites" && segments[1]) {
    const section = segments[2] || "overview";
    return {
      siteSlug: segments[1],
      siteSection: isSiteNavKey(section) ? section : undefined,
      usesDateRange: section !== "settings",
    };
  }
  if (segments.length === 0)
    return { orgPage: "all-sites", usesDateRange: true };
  if (segments[0] === "inbox")
    return { orgPage: "inbox", usesDateRange: false };
  // The organization's other pages all live under Settings, which charts
  // no period of the header's.
  return { orgPage: "settings", usesDateRange: false };
}

/**
 * Moving between report pages keeps what the page is looking at: its range,
 * interval, time zone, comparison and filters.
 */
function dashboardNavigationParams(
  searchParams: URLSearchParams,
): URLSearchParams {
  const next = new URLSearchParams();
  for (const [key, value] of searchParams) {
    if (
      key.startsWith("filter[") ||
      key === "compare" ||
      key.startsWith("compareFilter[") ||
      key === "range" ||
      key === "interval" ||
      key === "timeZone" ||
      key === "scope"
    ) {
      next.append(key, value);
    }
  }
  return next;
}

/** Builds report links that carry the current range and filters along. */
export function useDashboardNavHref(): (path: string) => string {
  const searchParams = useLiveSearchParams();
  return useCallback(
    (path: string) => {
      const query = serializeDashboardSearchParams(
        dashboardNavigationParams(searchParams),
      );
      return query ? `${path}?${query}` : path;
    },
    [searchParams],
  );
}
