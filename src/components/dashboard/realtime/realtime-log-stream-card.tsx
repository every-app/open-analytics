import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AutoResizer } from "@insightflare/ui/auto-resizer";
import { AutoTransition } from "@insightflare/ui/auto-transition";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@insightflare/ui/card";
import { PulseIcon } from "@phosphor-icons/react";
import { AnimatePresence, useReducedMotion } from "motion/react";

import { useDashboardQueryControls } from "@/components/dashboard/shell/dashboard-query-provider";
import { SectionMessage } from "@/components/optic";
import type { RealtimeEvent } from "@/lib/realtime/types";

import {
  RealtimeLogEventDetailsDrawer,
  RealtimeLogStreamItem,
} from "./log-stream-items";
import {
  INITIAL_VISIBLE_EVENTS,
  LOAD_MORE_STEP,
  LogStreamScrollbar,
  NESTED_DRAWER_EXIT_DURATION_MS,
  type RealtimeLogStreamCardProps,
  type RealtimeNestedEventDetail,
} from "./model";
export const RealtimeLogStreamCard = memo(function RealtimeLogStreamCard({
  locale,
  messages,
  hasConnected,
  events,
}: RealtimeLogStreamCardProps) {
  const { timeZone } = useDashboardQueryControls();
  const reduceLogItemMotion = useReducedMotion() ?? false;
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_EVENTS);
  const [selectedEvent, setSelectedEvent] = useState<RealtimeEvent | null>(
    null,
  );
  const [isEventDetailsOpen, setIsEventDetailsOpen] = useState(false);
  const [nestedEventDetails, setNestedEventDetails] = useState<
    RealtimeNestedEventDetail[]
  >([]);
  const nestedEventDetailKeyRef = useRef(0);
  const nestedEventDetailCloseTimersRef = useRef(new Map<string, number>());
  const nestedEventDetailsClearTimerRef = useRef<number | null>(null);
  const selectedEventClearTimerRef = useRef<number | null>(null);

  const visibleEvents = useMemo(
    () => events.slice(0, visibleCount),
    [events, visibleCount],
  );
  const hasMoreEvents = visibleCount < events.length;
  const isInitialLoading = !hasConnected && visibleEvents.length === 0;
  const logStateKey = isInitialLoading
    ? "loading"
    : visibleEvents.length === 0
      ? "empty"
      : "events";

  useEffect(() => {
    setVisibleCount((previous) => {
      if (events.length <= 0) return INITIAL_VISIBLE_EVENTS;
      return Math.min(
        events.length,
        Math.max(previous, INITIAL_VISIBLE_EVENTS),
      );
    });
  }, [events.length]);

  const loadMoreEvents = useCallback(() => {
    if (!hasMoreEvents) return;
    setVisibleCount((previous) =>
      Math.min(events.length, previous + LOAD_MORE_STEP),
    );
  }, [events.length, hasMoreEvents]);
  const clearSelectedEventTimer = useCallback(() => {
    if (selectedEventClearTimerRef.current === null) return;
    window.clearTimeout(selectedEventClearTimerRef.current);
    selectedEventClearTimerRef.current = null;
  }, []);
  const handleEventSelect = useCallback(
    (event: RealtimeEvent) => {
      clearSelectedEventTimer();
      setSelectedEvent(event);
      setIsEventDetailsOpen(true);
    },
    [clearSelectedEventTimer],
  );
  const openNestedEventDetail = useCallback((event: RealtimeEvent) => {
    nestedEventDetailKeyRef.current += 1;
    setNestedEventDetails((current) => [
      ...current,
      {
        event,
        open: true,
        stackKey: `event:${event.id}:${nestedEventDetailKeyRef.current}`,
      },
    ]);
  }, []);
  const closeNestedEventDetail = useCallback((stackKey: string) => {
    setNestedEventDetails((current) => {
      const index = current.findIndex((item) => item.stackKey === stackKey);
      if (index < 0) return current;

      return current.map((item, itemIndex) =>
        itemIndex >= index ? { ...item, open: false } : item,
      );
    });

    if (nestedEventDetailCloseTimersRef.current.has(stackKey)) return;
    const timerId = window.setTimeout(() => {
      nestedEventDetailCloseTimersRef.current.delete(stackKey);
      setNestedEventDetails((current) => {
        const index = current.findIndex((item) => item.stackKey === stackKey);
        return index < 0 ? current : current.slice(0, index);
      });
    }, NESTED_DRAWER_EXIT_DURATION_MS);
    nestedEventDetailCloseTimersRef.current.set(stackKey, timerId);
  }, []);
  const handleEventDetailsOpenChange = useCallback(
    (open: boolean) => {
      clearSelectedEventTimer();
      setIsEventDetailsOpen(open);
      if (!open) {
        selectedEventClearTimerRef.current = window.setTimeout(() => {
          selectedEventClearTimerRef.current = null;
          setSelectedEvent(null);
        }, NESTED_DRAWER_EXIT_DURATION_MS);
        setNestedEventDetails((current) =>
          current.map((item) => ({ ...item, open: false })),
        );
        if (nestedEventDetailsClearTimerRef.current !== null) {
          window.clearTimeout(nestedEventDetailsClearTimerRef.current);
        }
        nestedEventDetailsClearTimerRef.current = window.setTimeout(() => {
          nestedEventDetailsClearTimerRef.current = null;
          setNestedEventDetails([]);
        }, NESTED_DRAWER_EXIT_DURATION_MS);
      }
    },
    [clearSelectedEventTimer],
  );

  useEffect(() => {
    return () => {
      clearSelectedEventTimer();
      nestedEventDetailCloseTimersRef.current.forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      nestedEventDetailCloseTimersRef.current.clear();
      if (nestedEventDetailsClearTimerRef.current !== null) {
        window.clearTimeout(nestedEventDetailsClearTimerRef.current);
      }
    };
  }, [clearSelectedEventTimer]);
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{messages.realtime.recentEvents}</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          <AutoResizer initial duration={0.22}>
            <AutoTransition
              initial={false}
              duration={0.2}
              transitionKey={logStateKey}
            >
              {isInitialLoading ? (
                <div
                  className="oa-log"
                  role="status"
                  aria-label={messages.common.loading}
                >
                  {[192, 260, 168, 228].map((width) => (
                    <div key={width} className="oa-log-row oa-log-ghost">
                      <span className="o-skel size-7 shrink-0 rounded-full" />
                      <span className="grid flex-1 gap-2">
                        <span className="o-skel h-3.5" style={{ width }} />
                        <span className="o-skel h-3 w-64 max-w-full" />
                      </span>
                    </div>
                  ))}
                </div>
              ) : visibleEvents.length === 0 ? (
                <SectionMessage
                  compact
                  icon={PulseIcon}
                  title={messages.realtime.noEventsTitle}
                >
                  {messages.realtime.noEventsBody}
                </SectionMessage>
              ) : (
                <LogStreamScrollbar
                  className="max-h-[30rem]"
                  maskClassName="from-card via-card/80 to-transparent"
                  syncKey={`${visibleEvents.length}:${events.length}`}
                  onReachEnd={hasMoreEvents ? loadMoreEvents : null}
                >
                  <div>
                    <ul className="oa-log">
                      <AnimatePresence initial={false} mode="popLayout">
                        {visibleEvents.map((event) => (
                          <RealtimeLogStreamItem
                            key={event.id}
                            event={event}
                            locale={locale}
                            messages={messages}
                            timeZone={timeZone}
                            onSelect={handleEventSelect}
                            reduceMotion={reduceLogItemMotion}
                          />
                        ))}
                      </AnimatePresence>
                    </ul>
                  </div>
                </LogStreamScrollbar>
              )}
            </AutoTransition>
          </AutoResizer>
        </CardContent>
      </Card>
      <RealtimeLogEventDetailsDrawer
        event={selectedEvent}
        locale={locale}
        messages={messages}
        timeZone={timeZone}
        events={events}
        onSelect={openNestedEventDetail}
        open={isEventDetailsOpen}
        onOpenChange={handleEventDetailsOpenChange}
      />
      {nestedEventDetails.map((nestedDetail) => (
        <RealtimeLogEventDetailsDrawer
          key={nestedDetail.stackKey}
          event={nestedDetail.event}
          locale={locale}
          messages={messages}
          timeZone={timeZone}
          events={events}
          onSelect={openNestedEventDetail}
          open={nestedDetail.open}
          onOpenChange={(open) => {
            if (!open) closeNestedEventDetail(nestedDetail.stackKey);
          }}
        />
      ))}
    </>
  );
});
