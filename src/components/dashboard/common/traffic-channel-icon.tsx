import {
  CurrencyCircleDollarIcon,
  CurrencyDollarIcon,
  CursorIcon,
  EnvelopeSimpleIcon,
  ExportIcon,
  LinkIcon,
  MagnifyingGlassIcon,
  MegaphoneIcon,
  QuestionIcon,
  SparkleIcon,
  TagIcon,
} from "@phosphor-icons/react";

import type { TrafficChannelId } from "@/lib/analytics/traffic-channel-rules";
export function TrafficChannelIcon({ channel }: { channel: TrafficChannelId }) {
  const className = "size-4 text-muted-foreground";
  switch (channel) {
    case "ai_assistants":
      return <SparkleIcon className={className} />;
    case "organic_search":
      return <MagnifyingGlassIcon className={className} />;
    case "social":
      return <ExportIcon className={className} />;
    case "paid_search":
      return <CurrencyCircleDollarIcon className={className} />;
    case "paid_social":
      return <MegaphoneIcon className={className} />;
    case "display":
      return <CurrencyDollarIcon className={className} />;
    case "email":
      return <EnvelopeSimpleIcon className={className} />;
    case "affiliate":
    case "referral":
      return <LinkIcon className={className} />;
    case "campaign":
      return <TagIcon className={className} />;
    case "direct":
      return <CursorIcon className={className} />;
    case "other":
      return <QuestionIcon className={className} />;
  }
}
