import { type ReactNode } from "react";

import { cn } from "../../../lib/utils";
import { Card } from "../card";
import { OverlayScrollbar } from "../overlay-scrollbar";
import { Tabs, TabsList, TabsTrigger } from "../tabs";
import { VerticalScrollMask } from "../vertical-scroll-mask";
export interface TabbedScrollMaskCardTab<T extends string = string> {
  value: T;
  label: string;
}
interface TabbedScrollMaskCardProps<T extends string = string> {
  value: T;
  onValueChange: (value: T) => void;
  tabs: readonly TabbedScrollMaskCardTab<T>[];
  children: ReactNode;
  headerRight?: ReactNode;
  headerHidden?: boolean;
  syncKey?: string | number | boolean | null;
  className?: string;
  tabsListClassName?: string;
  tabTriggerClassName?: string;
  viewportClassName?: string;
}
export function TabbedScrollMaskCard<T extends string = string>({
  value,
  onValueChange,
  tabs,
  children,
  headerRight,
  headerHidden = false,
  syncKey,
  className,
  tabsListClassName,
  tabTriggerClassName,
  viewportClassName,
}: TabbedScrollMaskCardProps<T>) {
  return (
    <Card className={cn("gap-0 py-0 overflow-hidden", className)}>
      {headerHidden ? null : (
        <div>
          <Tabs
            value={value}
            onValueChange={(next) => onValueChange(next as T)}
            className="gap-0"
          >
            <div className="flex items-center gap-2 px-[var(--o-pad,20px)] pt-4 pb-3">
              {tabs.length === 1 ? (
                // One view: the panel's title, not a one-option control.
                <h2 className="o-panel-title min-w-0 flex-1 truncate">
                  {tabs[0]?.label}
                </h2>
              ) : (
                <OverlayScrollbar
                  axis="horizontal"
                  className="min-w-0 flex-1"
                  contentClassName="w-max min-w-full"
                  syncKey={value}
                >
                  <TabsList
                    className={cn(
                      "w-max min-w-max justify-start",
                      tabsListClassName,
                    )}
                  >
                    {tabs.map((tab) => (
                      <TabsTrigger
                        key={tab.value}
                        value={tab.value}
                        className={cn("flex-none", tabTriggerClassName)}
                      >
                        {tab.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </OverlayScrollbar>
              )}
              {headerRight ? (
                <div className="shrink-0">{headerRight}</div>
              ) : null}
            </div>
          </Tabs>
        </div>
      )}

      <VerticalScrollMask
        className={cn("max-h-[60vh]", viewportClassName)}
        contentClassName=""
        syncKey={syncKey}
        maskClassName="from-card via-card/80 to-transparent"
      >
        {children}
      </VerticalScrollMask>
    </Card>
  );
}
