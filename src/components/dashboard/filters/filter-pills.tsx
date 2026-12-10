import { useMemo } from "react";
import { XIcon } from "@phosphor-icons/react";

import {
  useApplyDashboardFilters,
  useClearDashboardFilters,
} from "@/components/dashboard/filters/use-dashboard-filters";
import { useDashboardQueryControls } from "@/components/dashboard/shell/dashboard-query-provider";
import { btnClass } from "@/components/optic";
import type { Locale } from "@/lib/i18n/config";
import type { AppMessages } from "@/lib/i18n/messages";
import { formatI18nTemplate } from "@/lib/i18n/template";
import { cn } from "@/lib/utils";

import { filterPills } from "./filter-pill-model";

/**
 * The page's active filters, one removable Optic chip each, and Clear for
 * all of them. Nothing while the page is unfiltered.
 */
export function FilterPills({
  locale,
  messages,
  className,
}: {
  locale: Locale;
  messages: AppMessages;
  className?: string;
}) {
  const { filters } = useDashboardQueryControls();
  const applyFilters = useApplyDashboardFilters();
  const clearFilters = useClearDashboardFilters();
  const pills = useMemo(
    () => filterPills(filters, messages, locale),
    [filters, locale, messages],
  );
  if (pills.length === 0) return null;

  return (
    <div
      role="group"
      aria-label={messages.filterPills.label}
      className={cn("flex flex-wrap items-center gap-1.5", className)}
    >
      {pills.map((pill) => (
        <span key={pill.key} className="o-chip max-w-full">
          <span className="truncate">{pill.label}</span>
          <button
            type="button"
            className="o-x"
            aria-label={formatI18nTemplate(messages.filterPills.remove, {
              filter: pill.label,
            })}
            onClick={() => applyFilters(pill.without)}
          >
            <XIcon aria-hidden />
          </button>
        </span>
      ))}
      <button
        type="button"
        className={btnClass("quiet", "sm")}
        onClick={clearFilters}
      >
        {messages.filters.clear}
      </button>
    </div>
  );
}
