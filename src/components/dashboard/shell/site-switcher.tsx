import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@insightflare/ui/dropdown-menu";
import {
  CaretUpDownIcon,
  CheckIcon,
  GearSixIcon,
  PlusIcon,
  SquaresFourIcon,
} from "@phosphor-icons/react";
import { useRouteContext } from "@tanstack/react-router";

import { CreateSiteDialog } from "@/components/dashboard/admin/create-site-dialog";
import { SiteBrandIcon } from "@/components/dashboard/common/site-brand-icon";
import { Favicon } from "@/components/optic";
import { buildSitePath } from "@/lib/dashboard/paths";
import type { AppMessages } from "@/lib/i18n/messages";
import Link from "@/lib/router";

import type { SidebarSite, SiteNavKey } from "./dashboard-shell/navigation";

/** In the phone's drawer a menu row is 44px tall, with the drawer's type. */
const MENU_ITEM_CLASS =
  "max-md:min-h-11 max-md:gap-3 max-md:px-3 max-md:text-base";

/**
 * The site the sidebar's pages belong to, and the way to another: each site
 * opens on the page you're on, all sites on the organization's dashboard.
 * Anyone in the organization adds a site from here too.
 */
export function SiteSwitcher({
  messages,
  sites,
  activeSite,
  activeSection,
  canManage,
  navHref,
  onNavigate,
}: {
  messages: AppMessages;
  sites: SidebarSite[];
  activeSite?: SidebarSite;
  activeSection?: SiteNavKey;
  canManage: boolean;
  navHref: (path: string) => string;
  onNavigate: () => void;
}) {
  // Detail pages belong to the old site; the section's own page stays.
  const section =
    activeSection && activeSection !== "overview" ? activeSection : undefined;
  const allSitesHref = navHref("/");
  const { teamContext } = useRouteContext({ from: "/_app" });
  const [createSiteOpen, setCreateSiteOpen] = useState(false);
  // Managers open a site's settings from the switcher's menu.
  const manageable = canManage && activeSite !== undefined;

  return (
    <>
      <DropdownMenu>
        {/* OpenSEO's project switcher: the one place a page names its site,
            so the name gets the whole row and wraps rather than being cut.
            Site settings lives in its menu. */}
        <DropdownMenuTrigger
          aria-label={messages.appNav.switchSite}
          className="o-switcher"
        >
          <SiteMark site={activeSite} />
          <span className="o-switcher-text">
            <span className="o-switcher-name">
              {activeSite?.name ?? messages.appNav.allSites}
            </span>
            {activeSite?.domain && activeSite.domain !== activeSite.name ? (
              <span className="o-switcher-domain">{activeSite.domain}</span>
            ) : null}
          </span>
          <CaretUpDownIcon className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
        >
          <DropdownMenuItem asChild className={MENU_ITEM_CLASS}>
            <Link href={allSitesHref} onClick={onNavigate}>
              <SquaresFourIcon />
              <span className="flex-1">{messages.appNav.allSites}</span>
              {activeSite ? null : <CheckIcon className="ml-auto" />}
            </Link>
          </DropdownMenuItem>
          {sites.length > 0 ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup className="max-h-[min(60vh,21rem)] overflow-y-auto">
                {sites.map((site) => (
                  <DropdownMenuItem
                    key={site.id}
                    asChild
                    className={MENU_ITEM_CLASS}
                  >
                    <Link
                      href={navHref(buildSitePath(site.slug, section))}
                      onClick={onNavigate}
                    >
                      <SiteBrandIcon
                        siteId={site.id}
                        siteName={site.name}
                        domain={site.domain}
                        iconSrc={site.iconPath}
                      />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate">{site.name}</span>
                        {site.domain !== site.name ? (
                          <span className="truncate text-xs text-muted-foreground">
                            {site.domain}
                          </span>
                        ) : null}
                      </span>
                      {site.id === activeSite?.id ? (
                        <CheckIcon className="ml-auto" />
                      ) : null}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </>
          ) : null}
          {canManage ? (
            <>
              <DropdownMenuSeparator />
              {manageable ? (
                <DropdownMenuItem asChild className={MENU_ITEM_CLASS}>
                  <Link
                    href={buildSitePath(activeSite.slug, "settings")}
                    aria-current={
                      activeSection === "settings" ? "page" : undefined
                    }
                    onClick={onNavigate}
                  >
                    <GearSixIcon />
                    <span>{messages.navigation.settings}</span>
                  </Link>
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem
                className={MENU_ITEM_CLASS}
                onSelect={() => setCreateSiteOpen(true)}
              >
                <PlusIcon />
                <span>{messages.appNav.addSite}</span>
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {canManage ? (
        <CreateSiteDialog
          open={createSiteOpen}
          onOpenChange={setCreateSiteOpen}
          messages={messages}
          teamId={teamContext.activeTeam.id}
        />
      ) : null}
    </>
  );
}

/**
 * The switcher's tile: the site's favicon, or the first letter of its name;
 * all sites take the grid icon.
 */
function SiteMark({ site }: { site?: SidebarSite }) {
  if (!site)
    return (
      <span className="o-switcher-mark" aria-hidden>
        <SquaresFourIcon className="size-4" />
      </span>
    );
  const letter = Array.from(site.name.trim())[0] ?? "";
  return (
    <span className="o-switcher-mark" aria-hidden>
      {site.domain || site.iconPath ? (
        // Keyed, so switching sites starts a fresh load of the new icon.
        <Favicon
          key={site.iconPath ?? site.domain}
          domain={site.domain}
          letter={letter}
          src={site.iconPath}
        />
      ) : (
        letter
      )}
    </span>
  );
}
