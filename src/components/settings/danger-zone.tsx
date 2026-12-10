import type { ReactNode } from "react";

import { Btn } from "@/components/optic";
import {
  SettingsCard,
  SettingsRow,
  SettingsSection,
} from "@/components/settings/settings-section";

/** A settings page's last section: its destructive actions, a row each. */
export function DangerZone({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <SettingsSection title={title}>
      <SettingsCard>{children}</SettingsCard>
    </SettingsSection>
  );
}

/** One destructive action: what it does, and the button that starts it. */
export function DangerRow({
  label,
  description,
  action,
  actionLabel,
  disabled = false,
  onClick,
}: {
  label: ReactNode;
  description: ReactNode;
  /** The button's label, the verb of the confirmation that follows. */
  action: ReactNode;
  /** The button's accessible name, naming the thing, as OpenSEO's do. */
  actionLabel?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <SettingsRow label={label} description={description}>
      <Btn
        variant="danger"
        size="sm"
        disabled={disabled}
        aria-label={actionLabel}
        onClick={onClick}
      >
        {action}
      </Btn>
    </SettingsRow>
  );
}
