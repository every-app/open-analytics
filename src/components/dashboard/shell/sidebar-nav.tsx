import {
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@insightflare/ui/sidebar";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";

import Link from "@/lib/router";

/**
 * OpenSEO's nav row (Optic draws it: muted until hovered, a flat fill on the
 * page you're on). In the phone's drawer a row is 44px tall with larger
 * type, and its label takes the row's width.
 */
export const SIDEBAR_NAV_BUTTON_CLASS =
  "max-md:!h-11 max-md:gap-3 max-md:px-3 max-md:!text-base max-md:[&_svg]:size-[1.125rem] max-md:[&>span:last-child]:max-w-none";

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
  icon: PhosphorIcon;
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
        <SidebarMenuBadge className="o-badge top-1.5 max-md:right-2 max-md:peer-data-[size=default]/menu-button:top-3">
          {badge > 99 ? "99+" : badge}
        </SidebarMenuBadge>
      ) : null}
    </SidebarMenuItem>
  );
}
