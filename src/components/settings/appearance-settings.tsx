import { MonitorIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";

import { Seg } from "@/components/optic";
import {
  SettingsCard,
  SettingsRow,
  SettingsSection,
} from "@/components/settings/settings-section";
import { type Theme, useTheme } from "@/components/theme-provider";
import type { AppMessages } from "@/lib/i18n/messages";

const THEMES = [
  { value: "system", icon: MonitorIcon },
  { value: "light", icon: SunIcon },
  { value: "dark", icon: MoonIcon },
] as const;

function themeLabel(messages: AppMessages, theme: Theme): string {
  if (theme === "light") return messages.actions.switchToLight;
  if (theme === "dark") return messages.actions.switchToDark;
  return messages.common.system;
}

/**
 * This browser's theme, as OpenSEO's Appearance: System, Light and Dark in
 * a small segmented control, each an icon with its name for screen readers.
 */
export function AppearanceSettings({ messages }: { messages: AppMessages }) {
  const { theme, setTheme } = useTheme();

  return (
    <SettingsSection title={messages.appNav.appearance}>
      <SettingsCard>
        <SettingsRow label={messages.common.theme}>
          <Seg
            size="sm"
            label={messages.common.theme}
            value={theme || "system"}
            onChange={setTheme}
            options={THEMES.map(({ value, icon: Icon }) => ({
              value,
              label: (
                <span
                  title={themeLabel(messages, value)}
                  className="flex items-center [&_svg]:size-4"
                >
                  <Icon aria-hidden />
                  <span className="sr-only">{themeLabel(messages, value)}</span>
                </span>
              ),
            }))}
          />
        </SettingsRow>
      </SettingsCard>
    </SettingsSection>
  );
}
