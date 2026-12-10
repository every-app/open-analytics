import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { Panel } from "./Panel";

/**
 * A card that stands in for a whole page: not found, a crash, no access.
 * From OpenSEO's StatusCard; its styles are src/styles/optic/status.css.
 */
export function StatusCard({
  title,
  children,
  actions,
  actionsAlign = "start",
  wide = false,
  centered = false,
}: {
  title?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  actionsAlign?: "start" | "end";
  /** 672px instead of 448px, for longer instructions. */
  wide?: boolean;
  /** Centered text and actions. */
  centered?: boolean;
}) {
  return (
    <Panel
      as="div"
      className={cn(
        "o-status",
        wide && "o-status-wide",
        centered && "o-status-center",
      )}
    >
      {title ? <h2 className="o-status-title">{title}</h2> : null}
      {children ? <div className="o-status-body">{children}</div> : null}
      {actions ? (
        <div
          className={cn(
            "o-status-actions",
            actionsAlign === "end" && "o-status-end",
          )}
        >
          {actions}
        </div>
      ) : null}
    </Panel>
  );
}
