import type { ReactNode } from "react";

export interface PageHeadingProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeading({ title, subtitle, actions }: PageHeadingProps) {
  return (
    // On phones a short title shares its row with the actions; a longer one,
    // or one with a subtitle, leaves them the row below.
    <div className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3 md:flex-nowrap md:items-start">
      <div className="min-w-0 space-y-1">
        <h1 className="break-words text-2xl font-semibold tracking-tight">
          {title}
        </h1>
        {subtitle ? (
          <p className="max-w-prose break-words text-sm text-muted-foreground">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 max-md:[&_[data-slot=button][data-size=default]]:h-10 max-md:[&_[data-slot=button][data-size=icon]]:size-10">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
