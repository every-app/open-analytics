import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useSidebar } from "@insightflare/ui/sidebar";
import { SidebarSimpleIcon } from "@phosphor-icons/react";

import { AppShellLayout } from "@/components/app-shell-layout";
import { LoadFailedContent } from "@/components/dashboard/common/table-states";
import { FilterPills } from "@/components/dashboard/filters/filter-pills";
import { DashboardHeaderControls } from "@/components/dashboard/shell/dashboard-header-controls";
import { RealtimeActiveBadge } from "@/components/dashboard/shell/dashboard-header-controls/realtime-badge";
import { DashboardQueryProvider } from "@/components/dashboard/shell/dashboard-query-provider";
import { useSiteTracking } from "@/components/dashboard/site-pages/common/use-site-tracking";
import { FirstViewsBanner } from "@/components/dashboard/site-pages/install/first-views-banner";
import { InstallScriptPage } from "@/components/dashboard/site-pages/install/install-script-page";
import { btnClass, Wordmark } from "@/components/optic";
import { useAccountTimeZonePreference } from "@/components/time-zone-provider";
import { buildSettingsPath, buildSitePath } from "@/lib/dashboard/paths";
import { canManageTeam } from "@/lib/dashboard/permissions";
import {
  parseFilterDocumentFromSearchParams,
  type TimeWindow,
} from "@/lib/dashboard/query-state";
import { type TeamData } from "@/lib/dashboard-api/client/edge";
import type { Locale } from "@/lib/i18n/config";
import type { AppMessages } from "@/lib/i18n/messages";
import Link from "@/lib/router";
import { usePathname, useSearchParams } from "@/lib/router";
import { cn } from "@/lib/utils";

import {
  parseShellRouteState,
  type SidebarSite,
  siteNavLabel,
} from "./dashboard-shell/navigation";
import { AppSidebar } from "./app-sidebar";
import { ShellHeadProvider } from "./page-head";

interface DashboardShellProps {
  locale: Locale;
  pathname: string;
  messages: AppMessages;
  user: {
    name: string;
    email: string;
    timeZone?: string;
  };
  /** The organization's workspace. */
  team: TeamData;
  gatewayUrl: string;
  sites: SidebarSite[];
  /** The organization's first page view, where All time on All sites starts. */
  firstDataAt: number | null;
  unreadAttentionCount?: number;
  initialQueryWindow?: TimeWindow;
  children: ReactNode;
}

export function DashboardShell({
  locale,
  pathname,
  messages,
  user,
  team,
  gatewayUrl,
  sites,
  firstDataAt,
  unreadAttentionCount = 0,
  initialQueryWindow,
  children,
}: DashboardShellProps) {
  useAccountTimeZonePreference(user.timeZone);
  const livePathname = usePathname() || pathname;
  const routeSearchParams = useSearchParams();
  const initialFilters = parseFilterDocumentFromSearchParams(routeSearchParams);
  const canManage = canManageTeam(team.membershipRole);
  const routeState = useMemo(
    () => parseShellRouteState(livePathname),
    [livePathname],
  );
  const activeSite = routeState.siteSlug
    ? sites.find(
        (site) =>
          site.slug === routeState.siteSlug || site.id === routeState.siteSlug,
      )
    : undefined;
  const section = routeState.siteSection;
  const siteTracking = useSiteTracking(activeSite?.id);
  const siteHasData = siteTracking.data?.hasData;
  // A site page waits for the site's tracking state: it decides between the
  // install view and the reports, and where All time starts. If it can't be
  // read, the page says so and offers to try again.
  const awaitingSiteTracking =
    activeSite !== undefined &&
    section !== undefined &&
    section !== "settings" &&
    siteTracking.data === undefined;
  // Until a site's first page view, its report pages show only how to
  // install the script; Site settings stays open.
  const awaitingFirstView =
    activeSite !== undefined &&
    section !== undefined &&
    section !== "settings" &&
    siteHasData === false;
  // The site whose first page views arrived while this page was open, until
  // its banner is dismissed.
  const [firstViewsSiteId, setFirstViewsSiteId] = useState<string>();
  const previousAwaiting = useRef({
    siteId: activeSite?.id,
    awaitingFirstView,
  });
  useEffect(() => {
    const previous = previousAwaiting.current;
    if (
      previous.siteId === activeSite?.id &&
      previous.awaitingFirstView &&
      siteHasData === true
    ) {
      setFirstViewsSiteId(activeSite?.id);
    }
    previousAwaiting.current = { siteId: activeSite?.id, awaitingFirstView };
  }, [activeSite?.id, awaitingFirstView, siteHasData]);
  // The first-run view and Settings (with its own navigation column) fill
  // the page; everything else is a column of Optic panels under its title.
  const contentClassName = awaitingFirstView
    ? "[&>[data-page-transition]]:flex [&>[data-page-transition]]:flex-1 [&>[data-page-transition]]:flex-col"
    : routeState.orgPage === "settings"
      ? "[&>[data-page-transition]]:flex [&>[data-page-transition]]:flex-1 [&>[data-page-transition]]:flex-col"
      : undefined;

  // Home before the first site has no period to pick, so no controls.
  const showControls =
    routeState.usesDateRange &&
    !(routeState.orgPage === "all-sites" && sites.length === 0) &&
    !awaitingSiteTracking &&
    !awaitingFirstView;
  const shellHead = {
    controls: showControls ? (
      <>
        {activeSite && routeState.siteSlug && section === "overview" ? (
          <RealtimeActiveBadge
            siteId={activeSite.id}
            href={buildSitePath(routeState.siteSlug, "realtime")}
            messages={messages}
          />
        ) : null}
        <DashboardHeaderControls
          locale={locale}
          messages={messages}
          siteId={activeSite?.id ?? ""}
          showDateControls={section !== "realtime"}
          showComparison={
            Boolean(routeState.siteSlug) && section !== "realtime"
          }
          showFilter={Boolean(routeState.siteSlug) && section !== "realtime"}
        />
      </>
    ) : null,
    below:
      showControls && routeState.siteSlug && section !== "realtime" ? (
        <FilterPills
          locale={locale}
          messages={messages}
          className="empty:hidden"
        />
      ) : null,
  };

  return (
    <DashboardQueryProvider
      scopeKey={activeSite?.id ?? ""}
      dataStart={
        routeState.siteSlug ? siteTracking.data?.firstDataAt : firstDataAt
      }
      initialWindow={initialQueryWindow}
      initialFilters={initialFilters}
    >
      <AppShellLayout
        sidebar={
          <AppSidebar
            messages={messages}
            routeState={routeState}
            sites={sites}
            activeSite={activeSite}
            canManage={canManage}
            unreadAttentionCount={unreadAttentionCount}
            gatewayUrl={gatewayUrl}
          />
        }
        mobileTopBar={<MobileTopBar messages={messages} />}
        contentClassName={contentClassName}
        contentDataAttributes={{ "data-dashboard-content": "" }}
      >
        <ShellHeadProvider value={shellHead}>
          {awaitingSiteTracking ? (
            siteTracking.failed ? (
              <div className="flex min-h-[280px] items-center justify-center text-sm text-destructive">
                <LoadFailedContent
                  messages={messages}
                  onRetry={siteTracking.retry}
                />
              </div>
            ) : null
          ) : awaitingFirstView ? (
            <InstallScriptPage
              messages={messages}
              siteId={activeSite.id}
              title={siteNavLabel(section ?? "overview", messages)}
            />
          ) : (
            <>
              {section === "overview" &&
              activeSite &&
              firstViewsSiteId === activeSite.id ? (
                <FirstViewsBanner
                  messages={messages}
                  reportsHref={buildSettingsPath("notifications")}
                  inviteHref={
                    canManage
                      ? `${gatewayUrl.replace(/\/$/, "")}/admin/users`
                      : undefined
                  }
                  onDismiss={() => setFirstViewsSiteId(undefined)}
                />
              ) : null}
              {children}
            </>
          )}
        </ShellHeadProvider>
      </AppShellLayout>
    </DashboardQueryProvider>
  );
}

/**
 * The bar above the page on phones (#47's thumb-sized one, in OpenSEO's
 * Optic finish): the sidebar's toggle and the lockup, both 40px tall.
 */
function MobileTopBar({ messages }: { messages: AppMessages }) {
  const { toggleSidebar } = useSidebar();
  return (
    <div className="o-topbar md:hidden">
      <button
        type="button"
        aria-label={messages.appNav.toggleSidebar}
        className={cn(btnClass("quiet", "lg"), "o-icon-btn")}
        onClick={toggleSidebar}
      >
        <SidebarSimpleIcon aria-hidden className="size-5" />
      </button>
      <Link href="/" className="o-brand min-w-0">
        <Wordmark name={messages.appName} />
      </Link>
    </div>
  );
}
