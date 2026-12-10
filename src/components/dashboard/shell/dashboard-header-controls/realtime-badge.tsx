import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@insightflare/ui/tooltip";

import {
  RealtimeStatusDot,
  realtimeStatusText,
} from "@/components/dashboard/realtime/realtime-status-indicator";
import { btnClass } from "@/components/optic";
import { useRealtimeChannelSelector } from "@/hooks/use-realtime-channel";
import type { AppMessages } from "@/lib/i18n/messages";
import { formatI18nTemplate } from "@/lib/i18n/template";
import type { RealtimeChannelState } from "@/lib/realtime/types";
import Link from "@/lib/router";
import { cn } from "@/lib/utils";

const selectRealtimeHeaderState = (state: RealtimeChannelState) => ({
  activeNow: state.activeNow,
  status: state.status,
  hasConnected: state.hasConnected,
});
type RealtimeHeaderState = ReturnType<typeof selectRealtimeHeaderState>;
const areRealtimeHeaderStatesEqual = (
  left: RealtimeHeaderState,
  right: RealtimeHeaderState,
) =>
  left.activeNow === right.activeNow &&
  left.status === right.status &&
  left.hasConnected === right.hasConnected;

/** A site's live count in the header, and the way to its Real-time page. */
export function RealtimeActiveBadge({
  siteId,
  href,
  messages,
}: {
  siteId: string;
  href: string;
  messages: AppMessages;
}) {
  const { activeNow, status, hasConnected } = useRealtimeChannelSelector(
    siteId,
    selectRealtimeHeaderState,
    areRealtimeHeaderStatesEqual,
  );
  const statusText = realtimeStatusText(messages, status);
  const valueText = hasConnected ? String(activeNow) : "--";
  const count = hasConnected ? activeNow : "–";
  const liveCount = formatI18nTemplate(messages.realtime.liveCount, { count });

  // A quiet link, not a badge: the live count is the normal state. The dot is
  // coloured only while someone is online.
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href={href}
          aria-label={liveCount}
          className={cn(btnClass("quiet"), "shrink-0 tabular-nums")}
        >
          <RealtimeStatusDot
            status={status}
            idle={hasConnected && activeNow === 0}
          />
          <span>{liveCount}</span>
        </Link>
      </TooltipTrigger>
      <TooltipContent side="bottom">{`${messages.realtime.activeNow}: ${valueText} · ${statusText}`}</TooltipContent>
    </Tooltip>
  );
}
