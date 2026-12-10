import { SidebarFooter, SidebarMenu } from "@insightflare/ui/sidebar";
import { GearSixIcon } from "@phosphor-icons/react";

import { buildSettingsPath } from "@/lib/dashboard/paths";
import type { AppMessages } from "@/lib/i18n/messages";

import { SidebarNavLink } from "./sidebar-nav";

/**
 * The sidebar's foot: Settings. The way back to the Every App gateway, where
 * people switch apps and sign out, is the sidebar's first row.
 */
export function SidebarFootLinks({
  messages,
  settingsActive,
  onNavigate,
}: {
  messages: AppMessages;
  settingsActive: boolean;
  onNavigate: () => void;
}) {
  return (
    <SidebarFooter className="gap-0 border-t border-sidebar-border pb-safe">
      <SidebarMenu>
        <SidebarNavLink
          href={buildSettingsPath()}
          icon={GearSixIcon}
          label={messages.appNav.settings}
          isActive={settingsActive}
          onNavigate={onNavigate}
        />
      </SidebarMenu>
    </SidebarFooter>
  );
}
