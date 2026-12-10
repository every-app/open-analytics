import { type ReactNode, useEffect, useRef, useState } from "react";
import { SiteTrafficStackChart } from "@insightflare/product-ui/charts";
import { TrafficPairBarChart } from "@insightflare/product-ui/charts";
import {
  ArrowUpRightIcon,
  CaretRightIcon,
  GearSixIcon,
  HourglassMediumIcon,
} from "@phosphor-icons/react";

import { SiteBrandIcon } from "@/components/dashboard/common/site-brand-icon";
import { useSiteTracking } from "@/components/dashboard/site-pages/common/use-site-tracking";
import { ChangeRateInline } from "@/components/dashboard/site-pages/overview/overview-model";
import { btnClass, Panel, PanelHead, SectionMessage } from "@/components/optic";
import {
  durationFormat,
  numberFormat,
  percentFormat,
} from "@/lib/dashboard/format";
import { buildSitePath } from "@/lib/dashboard/paths";
import { sharePath } from "@/lib/dashboard/share-path";
import Link from "@/lib/router";
import { cn } from "@/lib/utils";

import { useTeamManagementContext } from "./context";
import { SITE_CARD_MAX_TREND_POINTS } from "./model";

function DeferredSiteChart({ children }: { children: ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (typeof IntersectionObserver === "undefined") {
      setReady(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setReady(true);
        observer.disconnect();
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="relative h-[180px] w-full">
      {ready ? children : null}
    </div>
  );
}

/** A site's numbers, or that it's still waiting for its first page view. */
function SiteCardBody({
  siteId,
  siteSlug,
  children,
}: {
  siteId: string;
  siteSlug: string;
  children: ReactNode;
}) {
  const { messages } = useTeamManagementContext();
  if (useSiteTracking(siteId).data?.hasData === false) {
    return (
      <SectionMessage
        compact
        icon={HourglassMediumIcon}
        title={messages.getStarted.waitingTitle}
        actions={
          // Above the card's link, so it is its own target.
          <Link
            href={buildSitePath(siteSlug)}
            className={cn(btnClass("secondary", "sm"), "relative")}
          >
            {messages.getStarted.steps.tracking}
          </Link>
        }
      />
    );
  }
  return <div className="oa-site-body">{children}</div>;
}

/**
 * One of a site card's numbers: its name, the value and the change. Views and
 * Visitors carry their bar's swatch, so the stats are the chart's key.
 */
function SiteStat({
  label,
  swatch,
  children,
}: {
  label: string;
  swatch?: "views" | "visitors";
  children: ReactNode;
}) {
  return (
    <div className="oa-site-stat">
      <span className="oa-site-stat-k">
        {swatch ? (
          <span aria-hidden className={`oa-key oa-key-${swatch}`} />
        ) : null}
        {label}
      </span>
      <span className="oa-site-stat-v">{children}</span>
    </div>
  );
}

export function TeamManagementSitesPanel() {
  const {
    aggregateChartRenderData,
    aggregateChartSites,
    canManageSites,
    dashboardQuery,
    dashboardWindow,
    locale,
    messages,
    pagesPerSessionFormatter,
    siteDashboardCards,
  } = useTeamManagementContext();
  const copy = messages.teamManagement.sites;

  // An all-zero total says nothing; each site's card says what it waits for.
  const hasViews = siteDashboardCards.some((card) => card.overview.views > 0);

  return (
    <div className="flex flex-col gap-4">
      {hasViews ? (
        <Panel labelledBy="all-sites-traffic" className="overflow-visible">
          <PanelHead id="all-sites-traffic" title={copy.aggregateTitle} />
          <div className="oa-panel-chart">
            <SiteTrafficStackChart
              data={aggregateChartRenderData}
              sites={aggregateChartSites}
              from={dashboardWindow.from}
              to={dashboardWindow.to}
              locale={locale}
              timeZone={dashboardWindow.timeZone}
              interval={dashboardWindow.interval}
              viewsLabel={messages.common.views}
              visitorsLabel={messages.common.visitors}
              messages={messages}
              axisDateFormat="regular"
              loading={dashboardQuery.isFetching}
              className="h-[180px]"
            />
          </div>
        </Panel>
      ) : null}

      {siteDashboardCards.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {siteDashboardCards.map(
            ({ site, overview, pagesPerSession, changeRates, trend }) => (
              // The site's name links the whole card; the public link and
              // site settings sit above it.
              <Panel as="article" key={site.id} className="oa-site">
                <header className="oa-site-head">
                  <SiteBrandIcon
                    siteId={site.id}
                    siteName={site.name}
                    domain={site.domain}
                    iconSrc={site.iconPath}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="o-panel-title truncate">
                      <Link
                        href={buildSitePath(site.slug)}
                        aria-label={`${copy.openAnalytics}: ${site.name}`}
                        className="oa-site-link"
                      >
                        {site.name}
                      </Link>
                    </h2>
                    {site.name !== site.domain ? (
                      <p className="oa-site-domain">{site.domain}</p>
                    ) : null}
                  </div>
                  <div className="oa-site-actions">
                    {site.publicEnabled && site.publicSlug ? (
                      <a
                        href={sharePath(site.publicSlug)}
                        target="_blank"
                        rel="noreferrer"
                        title={copy.openPublic}
                        className={btnClass("quiet", "sm")}
                      >
                        {copy.public}
                        <ArrowUpRightIcon aria-hidden />
                      </a>
                    ) : null}
                    {canManageSites ? (
                      <Link
                        href={buildSitePath(site.slug, "settings")}
                        aria-label={`${messages.appNav.siteSettings}: ${site.name}`}
                        title={messages.appNav.siteSettings}
                        className={cn(btnClass("quiet", "sm"), "o-icon-btn")}
                      >
                        <GearSixIcon aria-hidden />
                      </Link>
                    ) : null}
                    <CaretRightIcon aria-hidden className="oa-site-go" />
                  </div>
                </header>

                <SiteCardBody siteId={site.id} siteSlug={site.slug}>
                  {/* Above the card's link, so the chart's tooltips work. */}
                  <DeferredSiteChart>
                    <TrafficPairBarChart
                      data={trend}
                      locale={locale}
                      timeZone={dashboardWindow.timeZone}
                      interval={dashboardWindow.interval}
                      viewsLabel={messages.common.views}
                      visitorsLabel={messages.common.visitors}
                      axisDateFormat="compact"
                      maxPoints={SITE_CARD_MAX_TREND_POINTS}
                      loading={dashboardQuery.isFetching}
                      range={dashboardWindow}
                    />
                  </DeferredSiteChart>

                  <div className="oa-site-stats">
                    <SiteStat label={messages.common.views} swatch="views">
                      {numberFormat(locale, overview.views)}
                      <ChangeRateInline value={changeRates.views} />
                    </SiteStat>
                    <SiteStat
                      label={messages.common.visitors}
                      swatch="visitors"
                    >
                      {numberFormat(locale, overview.visitors)}
                      <ChangeRateInline value={changeRates.visitors} />
                    </SiteStat>
                    <SiteStat label={messages.common.sessions}>
                      {numberFormat(locale, overview.sessions)}
                      <ChangeRateInline value={changeRates.sessions} />
                    </SiteStat>
                    <SiteStat label={messages.common.bounceRate}>
                      {percentFormat(locale, overview.bounceRate)}
                      <ChangeRateInline
                        value={changeRates.bounceRate}
                        lowerIsBetter
                      />
                    </SiteStat>
                    <SiteStat label={copy.pagesPerSession}>
                      {pagesPerSessionFormatter.format(pagesPerSession)}
                      <ChangeRateInline value={changeRates.pagesPerSession} />
                    </SiteStat>
                    <SiteStat label={messages.common.avgDuration}>
                      {durationFormat(locale, overview.avgDurationMs)}
                      <ChangeRateInline value={changeRates.avgDurationMs} />
                    </SiteStat>
                  </div>
                </SiteCardBody>
              </Panel>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
