import { useEffect, useMemo, useState } from "react";
import { AnimatedNumber } from "@insightflare/ui/animated-number";

import { RealtimeLogStreamCard } from "@/components/dashboard/realtime/realtime-log-stream-card";
import {
  RealtimeStatusDot,
  realtimeStatusText,
} from "@/components/dashboard/realtime/realtime-status-indicator";
import { RealtimeTrafficTrendCard } from "@/components/dashboard/realtime/realtime-traffic-trend-card";
import { AppPageHead } from "@/components/dashboard/shell/page-head";
import type { RealtimeMapStageProps } from "@/components/dashboard/site-pages/realtime/realtime-map-stage";
import {
  parseRealtimeCardFilters,
  RealtimeSummaryCardsSection,
} from "@/components/dashboard/site-pages/realtime/realtime-summary-cards-section";
import { Panel } from "@/components/optic";
import { useTheme } from "@/components/theme-provider";
import { useRealtimeChannelSelector } from "@/hooks/use-realtime-channel";
import { useLiveSearchParams } from "@/lib/dashboard/client/history";
import dynamic from "@/lib/dynamic";
import type { Locale } from "@/lib/i18n/config";
import type { AppMessages } from "@/lib/i18n/messages";
import type { RealtimeChannelState } from "@/lib/realtime/types";
interface RealtimeClientPageProps {
  locale: Locale;
  messages: AppMessages;
  siteId: string;
  siteDomain: string;
}
type EffectiveMapTheme = "light" | "dark";
const NUMBER_FLOW_BASELINE_STYLE = {
  lineHeight: 1,
  "--number-flow-mask-height": "0px",
  "--number-flow-mask-width": "0px",
} as const;
const selectRealtimePageState = (state: RealtimeChannelState) => ({
  status: state.status,
  hasConnected: state.hasConnected,
  activeNow: state.activeNow,
  visitorsLast30m: state.visitorsLast30m,
  viewsLast30m: state.viewsLast30m,
  events: state.events,
  points: state.points,
  visits: state.visits,
});
type RealtimePageState = ReturnType<typeof selectRealtimePageState>;
const areRealtimePageStatesEqual = (
  left: RealtimePageState,
  right: RealtimePageState,
) =>
  left.status === right.status &&
  left.hasConnected === right.hasConnected &&
  left.activeNow === right.activeNow &&
  left.visitorsLast30m === right.visitorsLast30m &&
  left.viewsLast30m === right.viewsLast30m &&
  Object.is(left.events, right.events) &&
  Object.is(left.points, right.points) &&
  Object.is(left.visits, right.visits);
const RealtimeMapStage = dynamic<RealtimeMapStageProps>(
  () =>
    import("@/components/dashboard/site-pages/realtime/realtime-map-stage").then(
      (module) => module.RealtimeMapStage,
    ),
  {
    ssr: false,
    loading: () => <div className="o-skel absolute inset-0 rounded-none" />,
  },
);
export function RealtimeClientPage({
  locale,
  messages,
  siteId,
  siteDomain,
}: RealtimeClientPageProps) {
  const searchParams = useLiveSearchParams();
  const realtime = useRealtimeChannelSelector(
    siteId,
    selectRealtimePageState,
    areRealtimePageStatesEqual,
    { enabled: Boolean(siteId) },
  );
  const { resolvedTheme } = useTheme();
  const searchParamsKey = searchParams.toString();

  const effectiveTheme: EffectiveMapTheme =
    resolvedTheme === "dark" ? "dark" : "light";
  // Keep URL filters for existing link context; realtime data stays unfiltered.
  const filters = useMemo(
    () => parseRealtimeCardFilters(new URLSearchParams(searchParamsKey)),
    [searchParamsKey],
  );
  const [enableRollingNumber, setEnableRollingNumber] = useState(false);

  useEffect(() => {
    if (!realtime.hasConnected) {
      setEnableRollingNumber(false);
      return;
    }

    const frame = requestAnimationFrame(() => {
      setEnableRollingNumber(true);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [realtime.hasConnected]);

  const showRealtimeMetrics = realtime.hasConnected;
  const statusLabel = realtimeStatusText(messages, realtime.status);
  const metrics = [
    {
      key: "active",
      label: messages.realtime.activeNow,
      value: realtime.activeNow,
    },
    {
      key: "visitors",
      label: messages.realtime.visitorsLast30m,
      value: realtime.visitorsLast30m,
    },
    {
      key: "views",
      label: messages.realtime.viewsLast30m,
      value: realtime.viewsLast30m,
    },
  ];

  return (
    <div className="oa-stack pb-6">
      <AppPageHead
        title={messages.navigation.realtime}
        oneRow
        // Connected is the normal state, so only the others are said.
        actions={
          realtime.status === "connected" ? null : (
            <span className="oa-live-status">
              <RealtimeStatusDot status={realtime.status} />
              {statusLabel}
            </span>
          )
        }
      />

      {/* The counts change in place: each has its own column, a fixed line
          height and tabular figures, so nothing around them moves. */}
      <Panel as="div" className="oa-live">
        <dl className="o-metrics oa-live-metrics">
          {metrics.map((metric) => (
            <div className="o-metric" key={metric.key}>
              <dt>{metric.label}</dt>
              <dd>
                {showRealtimeMetrics ? (
                  <AnimatedNumber
                    value={metric.value}
                    continuous={enableRollingNumber}
                    className="o-v"
                    style={NUMBER_FLOW_BASELINE_STYLE}
                  />
                ) : (
                  <span className="o-v o-nil">–</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
        <div className="oa-live-map">
          <RealtimeMapStage
            siteId={siteId}
            theme={effectiveTheme}
            points={realtime.points}
          />
        </div>
      </Panel>

      <RealtimeTrafficTrendCard
        locale={locale}
        messages={messages}
        hasConnected={realtime.hasConnected}
        events={realtime.events}
      />
      <RealtimeLogStreamCard
        locale={locale}
        messages={messages}
        hasConnected={realtime.hasConnected}
        events={realtime.events}
        visits={realtime.visits}
      />
      <RealtimeSummaryCardsSection
        locale={locale}
        messages={messages}
        siteId={siteId}
        siteDomain={siteDomain}
        visits={realtime.visits}
        filters={filters}
      />
    </div>
  );
}
