import { type ReactNode, useEffect, useState } from "react";
import {
  CaretDownIcon,
  CaretRightIcon,
  CheckIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";

import { btnClass, Panel, PanelHead } from "@/components/optic";
import { GET_STARTED_COLLAPSED_KEY } from "@/lib/dashboard/get-started";
import { buildSettingsPath, buildSitePath } from "@/lib/dashboard/paths";
import { requestAdminService } from "@/lib/dashboard-api/client/admin-service";
import type {
  GetStartedData,
  GetStartedStepId,
} from "@/lib/edge/admin/setup/get-started";
import { formatI18nTemplate } from "@/lib/i18n/template";
import Link from "@/lib/router";
import { cn } from "@/lib/utils";

import { useTeamManagementContext } from "./context";

/** Where a step leads: a page here, the gateway, or the create-site dialog. */
type StepTarget =
  | { kind: "href"; href: string }
  | { kind: "external"; href: string }
  | { kind: "action"; onClick: () => void };

/**
 * All sites' Get started panel: the next three steps in a numbered row (as
 * Optic's StartSteps), how many are done beside the title, and the done ones
 * folded underneath. The server picks the steps worth offering
 * (get-started.ts); the panel is gone once they're all done.
 */
export function GetStartedCard() {
  const { canManage, messages, dashboardSites, openCreateSiteDialog } =
    useTeamManagementContext();
  const { teamContext } = useRouteContext({ from: "/_app" });
  // Loaded with the page, so the card renders with it; refreshed after.
  const { getStarted } = useRouteContext({ from: "/_app/" });
  const copy = messages.getStarted;
  const query = useQuery({
    queryKey: ["dashboard", "get-started"],
    queryFn: ({ signal }) =>
      requestAdminService<GetStartedData>("get-started", { signal }),
    initialData: getStarted ?? undefined,
    enabled: canManage && typeof window !== "undefined",
  });
  // Folded away in this browser: the header and its progress stay. The
  // server renders it open; the root's init script marks <html> before paint
  // so CSS hides the steps until this state catches up.
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    setCollapsed(localStorage.getItem(GET_STARTED_COLLAPSED_KEY) === "1");
  }, []);
  const [showDone, setShowDone] = useState(false);

  const steps = query.data?.steps ?? [];
  const done = steps.filter((step) => step.done);
  const next = steps.filter((step) => !step.done).slice(0, 3);
  if (!canManage || next.length === 0) return null;

  // Until a page view arrives every site is still untracked, so the first
  // one's overview, with its snippet, is where tracking starts.
  const firstSite = dashboardSites[0];
  if (!firstSite) return null;
  const targets: Record<GetStartedStepId, StepTarget> = {
    site: { kind: "action", onClick: openCreateSiteDialog },
    tracking: { kind: "href", href: buildSitePath(firstSite.slug) },
    team: {
      kind: "external",
      href: `${teamContext.gatewayUrl.replace(/\/$/, "")}/admin/users`,
    },
    notifications: {
      kind: "href",
      href: buildSettingsPath("notifications"),
    },
    sharing: {
      kind: "href",
      href: buildSitePath(firstSite.slug, "settings"),
    },
  };

  const toggle = () => {
    const value = !collapsed;
    setCollapsed(value);
    localStorage.setItem(GET_STARTED_COLLAPSED_KEY, value ? "1" : "0");
    document.documentElement.toggleAttribute(
      "data-get-started-collapsed",
      value,
    );
  };

  return (
    <Panel labelledBy="get-started-title">
      <PanelHead
        id="get-started-title"
        title={copy.title}
        count={formatI18nTemplate(copy.progress, {
          done: done.length,
          total: steps.length,
        })}
        actions={
          <button
            type="button"
            className={cn(btnClass("quiet", "sm"), "o-icon-btn -mr-1.5")}
            aria-expanded={!collapsed}
            aria-controls="get-started-steps"
            aria-label={collapsed ? copy.showSteps : copy.hideSteps}
            onClick={toggle}
          >
            <CaretDownIcon
              aria-hidden
              className={cn(
                "transition-transform",
                collapsed ? null : "rotate-180",
              )}
            />
          </button>
        }
      />

      {collapsed ? null : (
        <div id="get-started-steps" data-get-started-steps="">
          <ol className="o-start-steps oa-start-steps">
            {next.map((step) => (
              <li
                key={step.id}
                style={{
                  counterSet: `o-start-step ${steps.indexOf(step) + 1}`,
                }}
              >
                <StepLink target={targets[step.id]}>
                  <b>{copy.steps[step.id]}</b>
                  <CaretRightIcon aria-hidden className="oa-step-go" />
                </StepLink>
              </li>
            ))}
          </ol>
          {done.length > 0 ? (
            <div className="oa-start-done">
              <button
                type="button"
                aria-expanded={showDone}
                aria-controls="get-started-done"
                onClick={() => setShowDone((value) => !value)}
                className={cn(btnClass("quiet", "sm"), "-ml-2")}
              >
                <CheckIcon aria-hidden className="text-[var(--o-good)]" />
                {formatI18nTemplate(copy.completed, { count: done.length })}
                <CaretRightIcon
                  aria-hidden
                  className={cn(
                    "text-[var(--o-ink-3)] transition-transform",
                    showDone && "rotate-90",
                  )}
                />
              </button>
              {showDone ? (
                <ul id="get-started-done">
                  {done.map((step) => (
                    <li key={step.id}>
                      <CheckIcon aria-hidden className="text-[var(--o-good)]" />
                      {copy.steps[step.id]}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </Panel>
  );
}

/** The whole step is the step's link, or its button. */
function StepLink({
  target,
  children,
}: {
  target: StepTarget;
  children: ReactNode;
}) {
  if (target.kind === "action") {
    return (
      <button type="button" onClick={target.onClick} className="oa-step">
        {children}
      </button>
    );
  }
  if (target.kind === "external") {
    return (
      <a
        href={target.href}
        target="_blank"
        rel="noreferrer"
        className="oa-step"
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={target.href} className="oa-step">
      {children}
    </Link>
  );
}
