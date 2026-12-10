import { useState } from "react";
import { CheckCircleIcon, CodeIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";

import { CodeBlock } from "@/components/common/code-block";
import { AppPageHead } from "@/components/dashboard/shell/page-head";
import { Panel, SectionMessage, Seg } from "@/components/optic";
import { useRealtimeChannelSelector } from "@/hooks/use-realtime-channel";
import { requestAdminService } from "@/lib/dashboard-api/client/admin-service";
import type { AppMessages } from "@/lib/i18n/messages";

/** Where people put the script, each with its one-line instruction. */
export enum InstallPlatform {
  Html = "html",
  WordPress = "wordpress",
  Shopify = "shopify",
  NextJs = "nextjs",
  TagManager = "gtm",
}

const PLATFORMS = Object.values(InstallPlatform);

/** The tag each platform's instruction names, set as code. */
const PLATFORM_TAG: Record<InstallPlatform, string> = {
  [InstallPlatform.Html]: "</head>",
  [InstallPlatform.WordPress]: "</head>",
  [InstallPlatform.Shopify]: "</head>",
  [InstallPlatform.NextJs]: "<head>",
  [InstallPlatform.TagManager]: "",
};

/** An instruction with its `{tag}` set as code. */
function WithTag({ template, tag }: { template: string; tag: string }) {
  const [before, after] = template.split("{tag}");
  if (after === undefined) return <>{template}</>;
  return (
    <>
      {before}
      <code className="rounded-[var(--o-r-xs)] bg-[var(--o-fill)] px-1 py-0.5 font-mono text-xs text-foreground shadow-[inset_0_0_0_1px_var(--o-line)]">
        {tag}
      </code>
      {after}
    </>
  );
}

/**
 * A site that has never received a page view, on every report page: its
 * tracking script, where to put it, and word the moment it starts working.
 * Optic's first-run shape: the page keeps its own title (the sidebar row you
 * clicked), then one panel with the page-size message, the platform and the
 * snippet on the message's text edge, and the status last.
 */
export function InstallScriptPage({
  messages,
  siteId,
  title,
}: {
  messages: AppMessages;
  siteId: string;
  /** The page's own title: Overview, Real-time or Goals & funnels. */
  title: string;
}) {
  const copy = messages.install;
  const [platform, setPlatform] = useState(InstallPlatform.Html);
  const snippet = useQuery({
    queryKey: ["dashboard", "site-script-snippet", siteId],
    queryFn: async ({ signal }) =>
      (
        await requestAdminService<{ snippet: string }>("script-snippet", {
          params: { siteId },
          signal,
        })
      ).snippet,
    enabled: typeof window !== "undefined",
  });
  // The live channel sees a page view at once; the reports, about a minute
  // later, once it's stored.
  const received = useRealtimeChannelSelector(
    siteId,
    (state) => state.viewsLast30m > 0,
  );

  return (
    <div className="oa-stack">
      <AppPageHead title={title} />
      <Panel labelledBy="oa-install-title" className="oa-install">
        <SectionMessage
          size="page"
          icon={CodeIcon}
          title={copy.title}
          titleId="oa-install-title"
        >
          <WithTag
            template={copy.steps[platform]}
            tag={PLATFORM_TAG[platform]}
          />
        </SectionMessage>
        <div className="oa-install-body">
          {/* Five platforms: on a phone the control scrolls sideways. */}
          <div className="oa-install-platforms">
            <Seg
              size="sm"
              label={copy.platform}
              value={platform}
              onChange={setPlatform}
              options={PLATFORMS.map((item) => ({
                value: item,
                label: copy.platforms[item],
              }))}
            />
          </div>
          {snippet.data ? (
            <CodeBlock
              value={snippet.data}
              copyLabel={messages.getStarted.copy}
              copiedLabel={messages.getStarted.copied}
            />
          ) : (
            <div className="o-skel h-10 w-full" aria-hidden />
          )}
        </div>
        <p role="status" className="oa-install-status" data-received={received}>
          <span className="oa-install-lead" aria-hidden>
            {received ? (
              <CheckCircleIcon weight="fill" />
            ) : (
              <span className="oa-install-wait" />
            )}
          </span>
          {received ? copy.received : copy.waiting}
        </p>
      </Panel>
    </div>
  );
}
