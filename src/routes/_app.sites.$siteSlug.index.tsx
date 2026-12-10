import { createFileRoute } from "@tanstack/react-router";

import { AppPageHead } from "@/components/dashboard/shell/page-head";
import { OverviewClientPage } from "@/components/dashboard/site-pages/overview/overview-client-page";
import { buildSitePath } from "@/lib/dashboard/paths";
import { dashboardPageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_app/sites/$siteSlug/")({
  head: ({ match }) => ({
    meta: [
      {
        title: dashboardPageTitle(
          match.context.messages.overview.title,
          match.context,
        ),
      },
    ],
  }),
  component: SiteOverviewPage,
});

function SiteOverviewPage() {
  const { locale, messages, siteContext } = Route.useRouteContext();
  return (
    <div className="oa-stack">
      {/* Named for the view, like its sidebar row; the site is named once, in
          the sidebar's switcher. On phones the controls take a row under it. */}
      <AppPageHead title={messages.navigation.overview} stack />
      <OverviewClientPage
        locale={locale}
        messages={messages}
        siteId={siteContext.activeSite.id}
        siteDomain={siteContext.activeSite.domain}
        goalsPath={buildSitePath(siteContext.activeSite.slug, "funnels")}
      />
    </div>
  );
}
