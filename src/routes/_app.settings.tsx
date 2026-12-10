import { createFileRoute, Link, Outlet } from "@tanstack/react-router";

import { navLinkActive, NavSeg } from "@/components/optic";
import { SettingsAreaContext } from "@/components/settings/settings-section";
import { SETTINGS_SECTIONS, type SettingsSection } from "@/lib/dashboard/paths";
import { canManageTeam } from "@/lib/dashboard/permissions";
import { dashboardPageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_app/settings")({
  head: ({ match }) => ({
    meta: [
      {
        title: dashboardPageTitle(
          match.context.messages.settingsNav.label,
          match.context,
        ),
      },
    ],
  }),
  component: SettingsLayout,
});

const SECTION_ROUTES = {
  account: "/settings/account",
  notifications: "/settings/notifications",
  system: "/settings/system",
} as const satisfies Record<SettingsSection, string>;

function SettingsLayout() {
  const { messages, teamContext } = Route.useRouteContext();
  const copy = messages.settingsNav;
  const canManage = canManageTeam(teamContext.activeTeam.membershipRole);
  const visible = SETTINGS_SECTIONS.filter(
    (section) => section.access === "member" || canManage,
  );
  const labels: Record<SettingsSection, string> = {
    account: copy.account,
    notifications: copy.notifications,
    system: copy.system,
  };

  // OpenSEO's workspace pattern: the area's title, its sections as a
  // segmented row of links under it, then the section's panels.
  const nav = (
    <NavSeg label={copy.label}>
      {visible.map((section) => (
        <Link
          key={section.key}
          to={SECTION_ROUTES[section.key]}
          activeOptions={{ includeSearch: false }}
          activeProps={navLinkActive}
        >
          {labels[section.key]}
        </Link>
      ))}
    </NavSeg>
  );

  return (
    <SettingsAreaContext.Provider value={{ title: copy.label, nav }}>
      <Outlet />
    </SettingsAreaContext.Provider>
  );
}
