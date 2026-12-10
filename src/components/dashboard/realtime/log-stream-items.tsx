import { memo, useMemo } from "react";
import { Icon } from "@iconify/react";
import { Clickable } from "@insightflare/ui/clickable";
import { GlobeIcon } from "@phosphor-icons/react";
import Avatar from "boring-avatars";
import { motion } from "motion/react";

import { shortDateTime } from "@/lib/dashboard/format";

import {
  areRealtimeLogStreamItemPropsEqual,
  BROWSER_APPLE_ICON_KEYS,
  BROWSER_ICON_DIR,
  classifyRealtimeLogEvent,
  DomainOrUrlIcon,
  formatLogTitle,
  LOG_STREAM_ITEM_LAYOUT_TRANSITION,
  LogoIcon,
  MetaItem,
  OS_APPLE_ICON_KEYS,
  OS_ICON_DIR,
  type RealtimeLogStreamItemMotionProps,
  type RealtimeLogStreamItemProps,
  RealtimeRelativeTime,
  resolveRealtimeEventDisplayData,
  UNKNOWN_ICON_KEY,
  VISITOR_AVATAR_COLORS,
} from "./model";
const RealtimeLogStreamItemCard = memo(function RealtimeLogStreamItemCard({
  event,
  locale,
  messages,
  timeZone,
}: RealtimeLogStreamItemProps) {
  const displayData = useMemo(
    () => resolveRealtimeEventDisplayData(locale, messages, event),
    [event, locale, messages],
  );
  const {
    avatarSeed,
    browserLabel,
    browserIconKey,
    countryFlagCode,
    countryLabel,
    osIconKey,
    osLabel,
    sourceLabel,
    title,
  } = displayData;
  const eventDateTime = useMemo(
    () => shortDateTime(locale, event.eventAt, timeZone),
    [event.eventAt, locale, timeZone],
  );

  return (
    <div className="oa-log-row">
      <div className="flex items-start gap-3">
        <div className="shrink-0 self-center">
          <Avatar
            size={28}
            name={avatarSeed}
            variant="ring"
            colors={VISITOR_AVATAR_COLORS}
            aria-hidden="true"
          />
        </div>
        <div className="flex min-w-0 flex-1 items-stretch justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <p className="min-w-0 text-sm font-medium wrap-break-word text-foreground max-sm:line-clamp-2 sm:truncate">
              {/* A path may break after any slash on a phone. */}
              {title.replaceAll("/", "/\u200B")}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <MetaItem
                icon={
                  <LogoIcon
                    src={`${BROWSER_ICON_DIR}/${browserIconKey}.svg`}
                    fallbackSrc={`${BROWSER_ICON_DIR}/${UNKNOWN_ICON_KEY}.svg`}
                    invertInDark={BROWSER_APPLE_ICON_KEYS.has(browserIconKey)}
                  />
                }
                label={browserLabel}
                hideLabelOnMobile
              />
              <MetaItem
                icon={
                  <LogoIcon
                    src={`${OS_ICON_DIR}/${osIconKey}.svg`}
                    fallbackSrc={`${OS_ICON_DIR}/${UNKNOWN_ICON_KEY}.svg`}
                    invertInDark={OS_APPLE_ICON_KEYS.has(osIconKey)}
                  />
                }
                label={osLabel}
                hideLabelOnMobile
              />
              <MetaItem
                icon={
                  countryFlagCode ? (
                    <Icon
                      icon={`flagpack:${countryFlagCode.toLowerCase()}`}
                      style={{ width: 16, height: 12 }}
                      className="block shrink-0"
                    />
                  ) : (
                    <GlobeIcon className="size-3.5 text-muted-foreground" />
                  )
                }
                label={countryLabel}
                hideLabelOnMobile
              />
              <MetaItem
                icon={
                  <DomainOrUrlIcon
                    label={sourceLabel}
                    unknownLabel={messages.overview.direct}
                  />
                }
                label={sourceLabel}
              />
            </div>
          </div>
          <div className="shrink-0 self-stretch">
            <div className="flex h-full flex-col items-end justify-between text-right text-xs tabular-nums sm:min-w-[7.5rem]">
              <p className="text-foreground">
                <RealtimeRelativeTime
                  locale={locale}
                  timestamp={event.eventAt}
                />
              </p>
              {/* On phones the event's details give its time. */}
              <p className="text-muted-foreground max-sm:hidden">
                {eventDateTime}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}, areRealtimeLogStreamItemPropsEqual);
function areRealtimeLogStreamItemMotionPropsEqual(
  previousProps: RealtimeLogStreamItemMotionProps,
  nextProps: RealtimeLogStreamItemMotionProps,
): boolean {
  return (
    areRealtimeLogStreamItemPropsEqual(previousProps, nextProps) &&
    previousProps.onSelect === nextProps.onSelect &&
    previousProps.reduceMotion === nextProps.reduceMotion
  );
}
export const RealtimeLogStreamItem = memo(function RealtimeLogStreamItem({
  event,
  locale,
  messages,
  timeZone,
  onSelect,
  reduceMotion,
}: RealtimeLogStreamItemMotionProps) {
  const title = formatLogTitle(
    messages,
    event,
    classifyRealtimeLogEvent(event),
  );

  return (
    <motion.li
      layout={reduceMotion ? false : "position"}
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
      transition={LOG_STREAM_ITEM_LAYOUT_TRANSITION}
      className="list-none"
    >
      <Clickable
        className="oa-log-hit block w-full text-left"
        onClick={() => {
          onSelect(event);
        }}
        enableHoverScale={false}
        tapScale={0.985}
        duration={0.14}
        aria-label={title}
      >
        <RealtimeLogStreamItemCard
          event={event}
          locale={locale}
          messages={messages}
          timeZone={timeZone}
        />
      </Clickable>
    </motion.li>
  );
}, areRealtimeLogStreamItemMotionPropsEqual);
export { RealtimeLogEventDetailsDrawer } from "./log-stream-event-details";
