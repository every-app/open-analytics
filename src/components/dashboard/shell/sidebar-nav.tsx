import {
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@insightflare/ui/sidebar";
import type { LucideIcon } from "lucide-react";

import Link from "@/lib/router";

/**
 * OpenSEO's nav row: muted until hovered, a primary bar beside the page
 * you're on. In the phone's drawer a row is 44px tall with larger type, and
 * its label takes the row's width.
 */
export const SIDEBAR_NAV_BUTTON_CLASS =
  "max-md:h-11 max-md:gap-3 max-md:px-3 max-md:text-base max-md:[&_svg]:size-[1.125rem] max-md:[&>span:last-child]:max-w-none relative text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground data-active:before:absolute data-active:before:inset-y-1 data-active:before:left-0 data-active:before:w-[3px] data-active:before:rounded-r-full data-active:before:bg-primary";

/** One link in the sidebar. */
export function SidebarNavLink({
  href,
  icon: Icon,
  label,
  isActive,
  badge,
  onNavigate,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  isActive: boolean;
  /** A count beside the label, such as unread messages. */
  badge?: number;
  onNavigate: () => void;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={isActive}
        className={SIDEBAR_NAV_BUTTON_CLASS}
      >
        <Link
          href={href}
          aria-current={isActive ? "page" : undefined}
          onClick={onNavigate}
        >
          <Icon className="size-4" />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
      {badge ? (
        <SidebarMenuBadge className="text-destructive max-md:right-2 max-md:text-sm max-md:peer-data-[size=default]/menu-button:top-3">
          {badge > 99 ? "99+" : badge}
        </SidebarMenuBadge>
      ) : null}
    </SidebarMenuItem>
  );
}
