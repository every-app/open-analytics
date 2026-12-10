import "@/lib/iconify";

import { LayerManagerProvider } from "@insightflare/ui/layer-manager";
import { SCROLLBAR_POLICY_INIT_SCRIPT } from "@insightflare/ui/overlay-scrollbar";
import { TooltipProvider } from "@insightflare/ui/tooltip";
import { IconContext } from "@phosphor-icons/react";
import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  ScriptOnce,
  Scripts,
  useLocation,
} from "@tanstack/react-router";

import globalStylesheetUrl from "@/app/globals.css?url";
import { AppToaster } from "@/components/app-toaster";
import { LayerSystemFixture } from "@/components/dashboard/site-pages/overview/layer-system-fixture";
import { GlobalScrollbars } from "@/components/global-scrollbars";
import { btnClass, StatusCard } from "@/components/optic";
import { OpticFinish } from "@/components/optic/finish/OpticFinish";
import { AppQueryProvider } from "@/components/query-client-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { TimeZoneProvider } from "@/components/time-zone-provider";
import { APP_NAME } from "@/lib/constants";
import { GET_STARTED_COLLAPSED_KEY } from "@/lib/dashboard/get-started";
import { loadGatewayHostname } from "@/lib/dashboard/route-data";
import { DEFAULT_LOCALE } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import Link from "@/lib/router";
import { readThemeScript } from "@/lib/theme-cookie";
// The shared `everyapp-theme` cookie first, then this app's own copy.
const THEME_INIT_SCRIPT = `(function(){try{${readThemeScript}var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';if(localStorage.getItem('${GET_STARTED_COLLAPSED_KEY}')==='1')document.documentElement.setAttribute('data-get-started-collapsed','')}catch(e){}})()`;
const ESBUILD_NAME_HELPER_SCRIPT = `(function(){if(typeof globalThis.__name!=="function"){globalThis.__name=function(target){return target}}})()`;
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    beforeLoad: () => ({
      locale: DEFAULT_LOCALE,
      messages: getMessages(DEFAULT_LOCALE),
    }),
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: APP_NAME },
        { name: "description", content: `${APP_NAME} analytics dashboard` },
      ],
      links: [
        { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
        { rel: "icon", href: "/favicon.ico", sizes: "any" },
        { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
        { rel: "manifest", href: "/site.webmanifest" },
        { rel: "stylesheet", href: globalStylesheetUrl },
        // The app's font. Without a preload the browser asks for it only once
        // text is on screen, paints the fallback, then rewraps every line when
        // Instrument Sans swaps in. Latin only; latin-ext loads on demand.
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          href: "/fonts/instrument-sans-latin.woff2",
          crossOrigin: "anonymous",
        },
      ],
    }),
    // Read once: GATEWAY_URL doesn't change while the page is open. A failed
    // read only keeps the theme in localStorage.
    loader: async () => ({
      gatewayHost: await loadGatewayHostname().catch(() => null),
    }),
    staleTime: Infinity,
    notFoundComponent: NotFoundPage,
    errorComponent: ErrorPage,
    component: RootDocument,
  },
);
// As in OpenSEO: bold Phosphor icons everywhere, 24px unless sized.
const ICON_DEFAULTS = { size: 24, weight: "bold" } as const;

function RootDocument() {
  const { queryClient } = Route.useRouteContext();
  const { gatewayHost } = Route.useLoaderData();

  return (
    // Optic, OpenSEO's glass finish, is on for every page (src/styles/optic.css).
    <html lang="en" data-finish="optic" suppressHydrationWarning>
      <head>
        <ScriptOnce>{SCROLLBAR_POLICY_INIT_SCRIPT}</ScriptOnce>
        <HeadContent />
        <ScriptOnce>{THEME_INIT_SCRIPT}</ScriptOnce>
      </head>
      <body className="antialiased">
        <GlobalScrollbars>
          <ScriptOnce>{ESBUILD_NAME_HELPER_SCRIPT}</ScriptOnce>
          <OpticFinish />
          <LayerManagerProvider>
            <LayerSystemFixture />
            <AppQueryProvider client={queryClient}>
              <TimeZoneProvider>
                <ThemeProvider gatewayHost={gatewayHost}>
                  <IconContext.Provider value={ICON_DEFAULTS}>
                    <TooltipProvider>
                      <Outlet />
                    </TooltipProvider>
                    <AppToaster />
                  </IconContext.Provider>
                </ThemeProvider>
              </TimeZoneProvider>
            </AppQueryProvider>
          </LayerManagerProvider>
        </GlobalScrollbars>
        <Scripts />
      </body>
    </html>
  );
}
/**
 * Who sees an error page, from where it happened: share links are public,
 * and app pages only reach signed-in members (server.ts). A share page's
 * visitor has no home here.
 */
function errorPageAudience(pathname: string) {
  const section = pathname.split("/")[1];
  const isShare = section === "share";
  return {
    signedIn: !isShare && section !== "runtime-config-error",
    hasHome: !isShare,
  };
}
export function NotFoundPage() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const copy = getMessages(DEFAULT_LOCALE).errorPage;

  return (
    <ErrorPageLayout
      title={copy.notFoundTitle}
      description={copy.notFoundDescription}
      homeHref={errorPageAudience(pathname).hasHome ? "/" : undefined}
      homeLabel={copy.homeAction}
    />
  );
}
export function ErrorPage({ error }: { error: Error }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const copy = getMessages(DEFAULT_LOCALE).errorPage;
  const errorName = error instanceof Error ? error.name : "Error";
  const errorMessage =
    error instanceof Error ? error.message : "Unexpected application error";
  const { signedIn, hasHome } = errorPageAudience(pathname);

  return (
    <ErrorPageLayout
      destructive
      title={copy.errorTitle}
      description={copy.errorDescription}
      homeHref={hasHome ? "/" : undefined}
      homeLabel={copy.homeAction}
      errorMessage={errorMessage}
      report={
        signedIn
          ? {
              href: buildErrorReportUrl({ pathname, errorName, errorMessage }),
              label: copy.reportAction,
            }
          : undefined
      }
    />
  );
}
function buildErrorReportUrl({
  pathname,
  errorName,
  errorMessage,
}: {
  pathname: string;
  errorName: string;
  errorMessage: string;
}) {
  const title = `[Bug] ${APP_NAME} 500 on ${pathname || "/"}`;
  const body = [
    "### What happened",
    "",
    "Please describe what you expected and what happened.",
    "",
    "### Diagnostic context",
    "- Status: 500",
    `- Path: ${pathname || "/"}`,
    `- Error type: ${errorName}`,
    `- Error message: ${errorMessage}`,
    "",
    "Generated by the OpenAnalytics error page.",
  ].join("\n");

  return `https://github.com/every-app/open-analytics/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}&labels=bug`;
}
function ErrorPageLayout({
  destructive = false,
  title,
  description,
  homeHref,
  homeLabel,
  errorMessage,
  report,
}: {
  destructive?: boolean;
  title: string;
  description: string;
  homeHref?: string;
  homeLabel: string;
  errorMessage?: string;
  report?: { href: string; label: string };
}) {
  // Optic's StatusCard, as OpenSEO's not-found and crash pages.
  return (
    <main className="grid min-h-svh place-items-center p-4">
      <StatusCard
        title={title}
        actions={
          homeHref || report ? (
            <>
              {homeHref ? (
                <Link href={homeHref} className={btnClass("primary", "sm")}>
                  {homeLabel}
                </Link>
              ) : null}
              {report ? (
                <Link
                  href={report.href}
                  target="_blank"
                  rel="noreferrer"
                  className={btnClass("secondary", "sm")}
                >
                  {report.label}
                </Link>
              ) : null}
            </>
          ) : undefined
        }
      >
        <p>{description}</p>
        {errorMessage ? (
          <p className={destructive ? "o-status-error" : undefined}>
            <code className="break-words">{errorMessage}</code>
          </p>
        ) : null}
      </StatusCard>
    </main>
  );
}
