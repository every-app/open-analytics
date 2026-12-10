import { createContext, type ReactNode, useContext, useId } from "react";

import { Panel, WorkspacePage } from "@/components/optic";
import { cn } from "@/lib/utils";

// Settings pages are OpenSEO's workspace pages (Optic): the page's title row,
// then glass panels, each a titled section of rows: what the setting is on the
// left, its control on the right.

/**
 * Set by an area with sections of its own (Settings): the title its pages
 * share and the section tabs under it.
 */
export const SettingsAreaContext = createContext<{
  title: string;
  nav: ReactNode;
} | null>(null);

/**
 * One settings page: its title row (the area's title and tabs when it sits in
 * one), then its sections. `wide` is for pages built around a table; the rest
 * keep a reading column.
 */
export function SettingsPage({
  title,
  subtitle,
  parent,
  actions,
  width,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  /** The way back, before the title (`o-crumb-link`s), as in OpenSEO. */
  parent?: ReactNode;
  actions?: ReactNode;
  width?: "default" | "wide";
  children: ReactNode;
}) {
  const area = useContext(SettingsAreaContext);
  return (
    <WorkspacePage
      title={area?.title ?? title}
      parent={parent}
      description={subtitle}
      actions={actions}
      nav={area?.nav}
      wide={width === "wide"}
    >
      {children}
    </WorkspacePage>
  );
}

/** A titled group of settings: a glass panel of one or more `SettingsCard`s. */
export function SettingsSection({
  title,
  description,
  action,
  children,
}: {
  title?: ReactNode;
  description?: ReactNode;
  /** A control beside the title, such as a "New" button for a table. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section className="o-ws-sec-wrap">
      <Panel
        as="div"
        className="o-ws-sec"
        labelledBy={title ? titleId : undefined}
      >
        {title || description || action ? (
          <header className="o-ws-sec-head">
            <div className="o-ws-sec-title">
              {title ? (
                <h2 className="o-panel-title" id={titleId}>
                  {title}
                </h2>
              ) : null}
              {description ? <p>{description}</p> : null}
            </div>
            {action ? <div className="o-ws-sec-actions">{action}</div> : null}
          </header>
        ) : null}
        {children}
      </Panel>
    </section>
  );
}

/**
 * The rows (or a table, or a form) of a section, under a hairline. Its own
 * content brings its side padding; rows carry the panel's.
 */
export function SettingsCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("o-ws-sec-body o-ws-flush", className)}>{children}</div>
  );
}

/**
 * One setting: its name and what it does on the left, its control on the
 * right. In a narrow panel the control drops under the text. Pass `htmlFor`
 * when the control is a single field, so the name labels it.
 */
export function SettingsRow({
  label,
  description,
  htmlFor,
  children,
  stacked = false,
}: {
  label: ReactNode;
  description?: ReactNode;
  htmlFor?: string;
  /** The control: a field, a select, a switch, a button or a status. */
  children?: ReactNode;
  /** Put the control under the text at every width, for wide controls. */
  stacked?: boolean;
}) {
  const Label = htmlFor ? "label" : "div";
  return (
    <div className={cn("o-ws-row o-ws-row-pad", stacked && "o-ws-row-stacked")}>
      <div className="o-ws-row-text">
        <Label htmlFor={htmlFor} className="o-ws-row-label">
          {label}
        </Label>
        {description ? (
          <div className="o-ws-row-desc">{description}</div>
        ) : null}
      </div>
      {children ? (
        <div className="o-ws-row-ctl o-ws-row-ctl-inline">{children}</div>
      ) : null}
    </div>
  );
}

/** A bar under a section's rows for its Save button and the like. */
export function SettingsCardFooter({
  children,
  note,
}: {
  children: ReactNode;
  /** A short line on the left, such as who may change the section. */
  note?: ReactNode;
}) {
  return (
    <footer className="o-ws-sec-foot">
      {note ? <div className="o-ws-foot-note">{note}</div> : null}
      {children}
    </footer>
  );
}
