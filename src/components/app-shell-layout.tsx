import type { ReactNode } from "react";
import { SidebarInset, SidebarProvider } from "@insightflare/ui/sidebar";

import { PageTransition } from "@/components/page-transition";
import { cn } from "@/lib/utils";

interface AppShellLayoutProps {
  sidebar: ReactNode;
  /** The bar above the page on phones: the sidebar's toggle and the name. */
  mobileTopBar: ReactNode;
  children: ReactNode;
  contentClassName?: string;
  contentDataAttributes?: Record<string, string>;
}

/**
 * OpenSEO's Optic frame: the sidebar and the page on one lit field, with no
 * panel around the page. The page scrolls under its own title row (an Optic
 * `o-page`), so the title and its actions scroll away with the content.
 */
export function AppShellLayout({
  sidebar,
  mobileTopBar,
  children,
  contentClassName,
  contentDataAttributes,
}: AppShellLayoutProps) {
  return (
    <SidebarProvider className="h-[100dvh] min-h-0 overflow-hidden">
      {sidebar}
      <SidebarInset className="o-canvas min-h-0 overflow-hidden">
        {mobileTopBar}
        <div className="o-page min-h-0 flex-1">
          <div className="o-scroll" data-page-scroll-container="">
            <div
              {...contentDataAttributes}
              className={cn(
                "flex min-h-full w-full min-w-0 flex-col",
                contentClassName,
              )}
            >
              <PageTransition>{children}</PageTransition>
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
