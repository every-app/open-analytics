import { Button } from "@insightflare/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@insightflare/ui/sidebar";
import { BellIcon, CaretLeftIcon, XIcon } from "@phosphor-icons/react";

import { SiteBrandIcon } from "@/components/dashboard/common/site-brand-icon";
import { Wordmark } from "@/components/optic";
import { buildSitePath } from "@/lib/dashboard/paths";
import type { AppMessages } from "@/lib/i18n/messages";
import Link from "@/lib/router";

import {
  type ShellRouteState,
  type SidebarSite,
  SITE_NAV_ITEMS,
  type SiteNavItem,
  siteNavItemIcon,
  siteNavLabel,
  useDashboardNavHref,
} from "./dashboard-shell/navigation";
import { SidebarFootLinks } from "./sidebar-foot-links";
import { SIDEBAR_NAV_BUTTON_CLASS, SidebarNavLink } from "./sidebar-nav";
import { SiteSwitcher } from "./site-switcher";

/**
 * The sidebar: the way back to Every App, the wordmark and the site
 * switcher, the site's pages when one is open or the list of sites otherwise
 * (none before the first site), then Settings.
 */
export function AppSidebar({
  messages,
  routeState,
  sites,
  activeSite,
  canManage,
  unreadAttentionCount,
  gatewayUrl,
}: {
  messages: AppMessages;
  routeState: ShellRouteState;
  sites: SidebarSite[];
  activeSite?: SidebarSite;
  canManage: boolean;
  unreadAttentionCount: number;
  gatewayUrl: string;
}) {
  const { setOpenMobile } = useSidebar();
  const closeMobile = () => setOpenMobile(false);
  const navHref = useDashboardNavHref();
  const siteSlug = activeSite?.slug ?? routeState.siteSlug;

  const siteItemHref = (key: SiteNavItem) =>
    siteSlug
      ? navHref(buildSitePath(siteSlug, key === "overview" ? undefined : key))
      : "";

  return (
    <Sidebar variant="inset" collapsible="offcanvas" className="md:!p-0">
      <SidebarHeader className="gap-0 px-2 pt-2 pb-1 max-md:pb-2">
        <div className="flex items-center justify-between">
          {/* The way back up, first in the sidebar as in every Every App app. */}
          <a
            href={gatewayUrl}
            aria-label={messages.sidebarHeader.backToEveryApp}
            className="mb-1 inline-flex h-7 w-fit items-center gap-0.5 rounded-md pl-0.5 pr-2 text-sm text-sidebar-foreground/60 transition-colors hover:text-sidebar-foreground max-md:mb-0 max-md:h-10 max-md:pr-3 max-md:text-base"
          >
            <CaretLeftIcon className="size-4" aria-hidden />
            <span>{messages.sidebarHeader.everyApp}</span>
          </a>
          {/* The phone's drawer covers the top bar's toggle, so it has its own. */}
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="-mr-1.5 md:hidden"
            aria-label={messages.appNav.toggleSidebar}
            onClick={closeMobile}
          >
            <XIcon aria-hidden />
          </Button>
        </div>
        <Link
          href="/"
          onClick={closeMobile}
          className="o-brand o-brand-sm px-2 pt-0.5 pb-3 max-md:pt-1 max-md:[--o-brand-h:20px]"
        >
          <Wordmark name={messages.appName} />
        </Link>
        <SiteSwitcher
          messages={messages}
          sites={sites}
          activeSite={activeSite}
          activeSection={routeState.siteSection}
          canManage={canManage}
          navHref={navHref}
          onNavigate={closeMobile}
        />
      </SidebarHeader>

      <SidebarContent>
        <nav aria-label={messages.appNav.mainNavigation}>
          <SidebarGroup className="py-1">
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarNavLink
                  href="/inbox"
                  icon={BellIcon}
                  label={messages.appNav.inbox}
                  isActive={routeState.orgPage === "inbox"}
                  badge={unreadAttentionCount}
                  onNavigate={closeMobile}
                />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {siteSlug ? (
            <SidebarGroup className="py-1">
              <SidebarGroupContent>
                <SidebarMenu>
                  {SITE_NAV_ITEMS.map((item) => (
                    <SidebarNavLink
                      key={item}
                      href={siteItemHref(item)}
                      icon={siteNavItemIcon(item)}
                      label={siteNavLabel(item, messages)}
                      isActive={routeState.siteSection === item}
                      onNavigate={closeMobile}
                    />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ) : null}

          {siteSlug || sites.length === 0 ? null : (
            <SidebarGroup className="py-1">
              <SidebarGroupLabel>{messages.appNav.sites}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {sites.map((site) => (
                    <SidebarMenuItem key={site.id}>
                      <SidebarMenuButton
                        asChild
                        className={SIDEBAR_NAV_BUTTON_CLASS}
                      >
                        <Link
                          href={navHref(buildSitePath(site.slug))}
                          onClick={closeMobile}
                        >
                          <SiteBrandIcon
                            siteId={site.id}
                            siteName={site.name}
                            domain={site.domain}
                            iconSrc={site.iconPath}
                          />
                          <span>{site.name}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </nav>
      </SidebarContent>

      <SidebarFootLinks
        messages={messages}
        settingsActive={routeState.orgPage === "settings"}
        onNavigate={closeMobile}
      />
    </Sidebar>
  );
}
