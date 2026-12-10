import { type ReactNode, useMemo, useState } from "react";
import { ChevronDownIcon, ChevronUpIcon, RotateCwIcon } from "lucide-react";
import { AnimatePresence, useReducedMotion } from "motion/react";

import { cn } from "../../../lib/utils";
import { Button } from "../button";
import {
  DataTableSkeletonRows as TabbedDataTableSkeletonRows,
  DataTableSwitch,
} from "../data-table-switch";
import type {
  TabbedDataTableColumn,
  TabbedDataTableRowAdapter,
  TabbedDataTableRowBase,
  TabbedDataTableRowContext,
  TabbedDataTableSortState,
  TabbedDataTableTab,
} from "../tabbed-table.types";
import {
  createTabRecord,
  firstSortableColumnKey,
  getColumnsForTab,
} from "../tabbed-table.utils";
import { TableCell, TableHead, TableRow } from "../table";
import { AnimatedDataTableRow } from "./animated-data-table-row";
import { TabbedScrollMaskCard } from "./tabbed-scroll-mask-card";
import { useLoadMoreSentinel } from "./use-load-more-sentinel";

type NonEmptyTabs<TTab extends string> = readonly [
  TabbedDataTableTab<TTab>,
  ...TabbedDataTableTab<TTab>[],
];

export type TabbedDataTableViewState =
  "ready" | "loading" | "loading-more" | "empty" | "error";

type ViewRowAdapter<
  TRow extends TabbedDataTableRowBase,
  TTab extends string,
  TKey extends string,
> = Pick<
  TabbedDataTableRowAdapter<TRow, TTab, TKey>,
  | "renderLabel"
  | "getKey"
  | "getActive"
  | "getInteractive"
  | "getClassName"
  | "onClick"
>;

export interface TabbedDataTableViewProps<
  TTab extends string,
  TRow extends TabbedDataTableRowBase,
  TKey extends string = string,
> {
  tabs: NonEmptyTabs<TTab>;
  columns:
    | readonly TabbedDataTableColumn<TRow, TKey, TTab>[]
    | ((tab: TTab) => readonly TabbedDataTableColumn<TRow, TKey, TTab>[]);
  rows: readonly TRow[];
  rowsByTab?: Partial<Record<TTab, readonly TRow[]>>;
  state: TabbedDataTableViewState;
  value?: TTab;
  defaultValue?: TTab;
  onValueChange?: (value: TTab) => void;
  sortByTab?: Partial<Record<TTab, TabbedDataTableSortState<TKey>>>;
  defaultSort?: TabbedDataTableSortState<TKey>;
  onSortChange?: (tab: TTab, sort: TabbedDataTableSortState<TKey>) => void;
  sortActionLabel?: (columnLabel: string) => string;
  labelColumnLabel?: string | ((tab: TabbedDataTableTab<TTab>) => string);
  loadingLabel: string;
  emptyLabel: ReactNode;
  errorLabel?: ReactNode;
  /** Shown beside the error label; reloads the failed rows. */
  retryLabel?: string;
  onRetry?: () => void;
  loadingMoreLabel?: string;
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadingRows?: ReactNode;
  footer?: ReactNode;
  headerRight?: ReactNode;
  headerHidden?: boolean;
  className?: string;
  tabsListClassName?: string;
  tabTriggerClassName?: string;
  viewportClassName?: string;
  syncKey?: string | number | boolean | null;
  contentKey?: string | number;
  rowKeyPrefix?: string;
  rowAdapter?: ViewRowAdapter<TRow, TTab, TKey>;
  renderLabel?: (
    row: TRow,
    context: TabbedDataTableRowContext<TRow, TTab, TKey>,
  ) => ReactNode;
  progress?: false | "sort" | TKey;
  getRowKey?: (row: TRow, tab: TTab) => string;
  getRowActive?: (row: TRow, tab: TTab) => boolean;
  getRowInteractive?: (row: TRow, tab: TTab) => boolean;
  getRowClassName?: (
    row: TRow,
    context: TabbedDataTableRowContext<TRow, TTab, TKey>,
  ) => string | undefined;
  onRowClick?: (
    row: TRow,
    context: TabbedDataTableRowContext<TRow, TTab, TKey>,
  ) => void;
  formatNumber?: (value: number, row: TRow, tab: TTab) => ReactNode;
  animate?: boolean;
}

interface TabbedDataTableHeaderProps<
  TTab extends string,
  TRow extends TabbedDataTableRowBase,
  TKey extends string,
> {
  tabs: NonEmptyTabs<TTab>;
  tab: TTab;
  columns: readonly TabbedDataTableColumn<TRow, TKey, TTab>[];
  sort: TabbedDataTableSortState<TKey>;
  labelColumnLabel?: string | ((tab: TabbedDataTableTab<TTab>) => string);
  sortActionLabel?: (columnLabel: string) => string;
  onSortChange: (tab: TTab, sort: TabbedDataTableSortState<TKey>) => void;
}

/** The index of the last column a phone shows. */
function lastPhoneColumn(columns: readonly { hideOnPhone?: boolean }[]) {
  for (let index = columns.length - 1; index >= 0; index--) {
    if (!columns[index]?.hideOnPhone) return index;
  }
  return columns.length - 1;
}

export function TabbedDataTableHeader<
  TTab extends string,
  TRow extends TabbedDataTableRowBase,
  TKey extends string,
>({
  tabs,
  tab,
  columns,
  sort,
  labelColumnLabel,
  sortActionLabel,
  onSortChange,
}: TabbedDataTableHeaderProps<TTab, TRow, TKey>) {
  const tabMeta = tabs.find((candidate) => candidate.value === tab) ?? tabs[0];
  const firstColumnLabel =
    typeof labelColumnLabel === "function"
      ? labelColumnLabel(tabMeta)
      : (labelColumnLabel ?? tabMeta.columnLabel ?? tabMeta.label);

  return (
    <TableRow className="hover:bg-transparent">
      {/* The cells pad themselves (the table's own first/last padding is off),
          so text sits on the panel's edge. At least 13rem (8rem on phones, so three figures fit beside it), so
          a long name (a goal, a page) wraps into a few lines rather than a
          narrow strip when the figures need the room. */}
      <TableHead className="h-8 min-w-32 p-0 first:pl-0 sm:min-w-52">
        <div className="px-[var(--o-pad,20px)]">{firstColumnLabel}</div>
      </TableHead>
      {columns.map((column, columnIndex) => {
        const sortable = column.sortable !== false;
        const active = sort.key === column.key;
        // The last column's figures end on the panel's edge (20px), and so
        // does its heading; on phones, the last one that shows.
        const last = columnIndex === columns.length - 1;
        const lastOnPhone = columnIndex === lastPhoneColumn(columns);

        return (
          <TableHead
            key={column.key}
            aria-sort={
              sortable && active
                ? sort.direction === "asc"
                  ? "ascending"
                  : "descending"
                : "none"
            }
            className={cn(
              "h-8 w-20 p-0 last:pr-0",
              column.widthClassName,
              column.hideOnPhone && "max-sm:hidden",
            )}
          >
            <div
              className={cn(
                "flex justify-end",
                last ? "pr-[var(--o-pad,20px)] pl-2" : "px-2",
                lastOnPhone && !last && "max-sm:pr-[var(--o-pad,20px)]",
              )}
            >
              <button
                type="button"
                aria-label={
                  sortable ? sortActionLabel?.(column.label) : undefined
                }
                className={cn(
                  "inline-flex items-center gap-1 whitespace-nowrap transition-colors",
                  // On phones the sort is tapped across a thumb's height.
                  sortable &&
                    "max-md:relative max-md:before:absolute max-md:before:-inset-x-2 max-md:before:-inset-y-3",
                  active ? "text-foreground" : "text-muted-foreground",
                  !sortable && "cursor-default",
                  column.headerClassName,
                )}
                onClick={() => {
                  if (!sortable) return;
                  onSortChange(tab, {
                    key: column.key,
                    direction:
                      active && sort.direction === "desc" ? "asc" : "desc",
                  });
                }}
              >
                {column.label}
                {sortable ? (
                  active ? (
                    sort.direction === "desc" ? (
                      <ChevronDownIcon className="size-3.5" />
                    ) : (
                      <ChevronUpIcon className="size-3.5" />
                    )
                  ) : (
                    <span className="inline-flex flex-col leading-none text-muted-foreground">
                      <ChevronUpIcon className="-mb-1 size-3.5" />
                      <ChevronDownIcon className="-mt-1 size-3.5" />
                    </span>
                  )
                ) : null}
              </button>
            </div>
          </TableHead>
        );
      })}
    </TableRow>
  );
}

interface TabbedDataTableRowsProps<
  TTab extends string,
  TRow extends TabbedDataTableRowBase,
  TKey extends string,
> {
  tab: TTab;
  rows: readonly TRow[];
  columns: readonly TabbedDataTableColumn<TRow, TKey, TTab>[];
  sort: TabbedDataTableSortState<TKey>;
  source: "card" | "search";
  rowAdapter?: ViewRowAdapter<TRow, TTab, TKey>;
  renderLabel?: (
    row: TRow,
    context: TabbedDataTableRowContext<TRow, TTab, TKey>,
  ) => ReactNode;
  progress?: false | "sort" | TKey;
  rowKeyPrefix?: string;
  getRowKey?: (row: TRow, tab: TTab) => string;
  getRowActive?: (row: TRow, tab: TTab) => boolean;
  getRowInteractive?: (row: TRow, tab: TTab) => boolean;
  getRowClassName?: (
    row: TRow,
    context: TabbedDataTableRowContext<TRow, TTab, TKey>,
  ) => string | undefined;
  onRowClick?: (
    row: TRow,
    context: TabbedDataTableRowContext<TRow, TTab, TKey>,
  ) => void;
  formatNumber?: (value: number, row: TRow, tab: TTab) => ReactNode;
}

export function TabbedDataTableRows<
  TTab extends string,
  TRow extends TabbedDataTableRowBase,
  TKey extends string,
>({
  tab,
  rows,
  columns,
  sort,
  source,
  rowAdapter,
  renderLabel,
  progress = "sort",
  rowKeyPrefix,
  getRowKey,
  getRowActive,
  getRowInteractive,
  getRowClassName,
  onRowClick,
  formatNumber,
}: TabbedDataTableRowsProps<TTab, TRow, TKey>) {
  const reduceMotion = useReducedMotion() ?? false;
  const progressColumn =
    progress === false
      ? null
      : (columns.find((column) =>
          progress === "sort"
            ? column.key === sort.key
            : column.key === progress,
        ) ?? columns[0]);
  const progressTotal = progressColumn
    ? rows.reduce(
        (sum, row) =>
          sum +
          Math.max(
            0,
            Number(
              progressColumn.sortValue?.(row, tab) ??
                progressColumn.getValue(row, tab),
            ),
          ),
        0,
      )
    : 0;

  return (
    <AnimatePresence initial={false} mode="popLayout">
      {rows.map((row, index) => {
        const key =
          rowAdapter?.getKey?.(row, tab) ??
          getRowKey?.(row, tab) ??
          row.key ??
          String(index);
        const rowValue = progressColumn
          ? Math.max(
              0,
              Number(
                progressColumn.sortValue?.(row, tab) ??
                  progressColumn.getValue(row, tab),
              ),
            )
          : 0;
        const progressPercent =
          progressColumn && progressTotal > 0
            ? Math.min(100, (rowValue / progressTotal) * 100)
            : 0;
        const context = { row, tab, sort, source };
        const active =
          rowAdapter?.getActive?.(row, tab) ??
          getRowActive?.(row, tab) ??
          false;
        const interactive =
          rowAdapter?.getInteractive?.(row, tab) ??
          getRowInteractive?.(row, tab) ??
          Boolean(rowAdapter?.onClick ?? onRowClick);

        return (
          <AnimatedDataTableRow
            key={`${rowKeyPrefix ?? source}-${tab}-${key}`}
            reduceMotion={reduceMotion}
            className={cn(
              "group/row bg-no-repeat transition-[background-size,filter] duration-300 ease-out hover:bg-transparent",
              interactive
                ? "cursor-pointer hover:brightness-95"
                : "cursor-default",
              active && "brightness-95",
              rowAdapter?.getClassName?.(row, context),
              getRowClassName?.(row, context),
            )}
            style={
              progressColumn
                ? {
                    backgroundImage:
                      "linear-gradient(90deg, var(--oa-row-bar, var(--muted)) 0%, var(--oa-row-bar, var(--muted)) 100%)",
                    backgroundSize: `${progressPercent.toFixed(2)}% 100%`,
                    backgroundPosition: "left top",
                  }
                : undefined
            }
            onClick={() => (rowAdapter?.onClick ?? onRowClick)?.(row, context)}
          >
            <TableCell className="whitespace-normal p-0 align-top first:pl-0">
              <div className="min-w-32 px-[var(--o-pad,20px)] py-2 leading-5 whitespace-normal break-words sm:min-w-36">
                {(
                  rowAdapter?.renderLabel ??
                  renderLabel ??
                  ((fallbackRow: TRow) => fallbackRow.key ?? "")
                )(row, context)}
              </div>
            </TableCell>
            {columns.map((column, columnIndex) => {
              const value = column.getValue(row, tab);
              return (
                <TableCell
                  key={column.key}
                  className={cn(
                    "p-0 last:pr-0",
                    column.hideOnPhone && "max-sm:hidden",
                  )}
                >
                  <div
                    className={cn(
                      columnIndex === columns.length - 1
                        ? "px-[var(--o-pad,20px)] py-2 text-right"
                        : "px-2 py-2 text-right",
                      columnIndex === lastPhoneColumn(columns) &&
                        columnIndex !== columns.length - 1 &&
                        "max-sm:pr-[var(--o-pad,20px)]",
                      column.className,
                    )}
                  >
                    {column.format?.(value, row, tab) ??
                      formatNumber?.(value, row, tab) ??
                      value}
                  </div>
                </TableCell>
              );
            })}
          </AnimatedDataTableRow>
        );
      })}
    </AnimatePresence>
  );
}

export function TabbedDataTableView<
  TTab extends string,
  TRow extends TabbedDataTableRowBase,
  TKey extends string = string,
>({
  tabs,
  columns,
  rows,
  rowsByTab,
  state,
  value,
  defaultValue,
  onValueChange,
  sortByTab: controlledSortByTab,
  defaultSort,
  onSortChange,
  sortActionLabel,
  labelColumnLabel,
  loadingLabel,
  emptyLabel,
  errorLabel,
  retryLabel,
  onRetry,
  loadingMoreLabel,
  hasMore = false,
  onLoadMore,
  loadingRows,
  footer,
  headerRight,
  headerHidden,
  className,
  tabsListClassName,
  tabTriggerClassName,
  viewportClassName,
  syncKey,
  contentKey,
  rowKeyPrefix,
  rowAdapter,
  renderLabel,
  progress = "sort",
  getRowKey,
  getRowActive,
  getRowInteractive,
  getRowClassName,
  onRowClick,
  formatNumber,
  animate = true,
}: TabbedDataTableViewProps<TTab, TRow, TKey>) {
  const controlled = value !== undefined;
  const [internalTab, setInternalTab] = useState<TTab>(
    defaultValue ?? tabs[0].value,
  );
  const selectedTab = value ?? internalTab;
  const activeTab = tabs.some((tab) => tab.value === selectedTab)
    ? selectedTab
    : tabs[0].value;
  const activeColumns = getColumnsForTab(columns, activeTab);
  const activeRows = rowsByTab?.[activeTab] ?? rows;
  const canLoadMore = state === "ready" && hasMore && onLoadMore !== undefined;
  const setLoadMoreSentinel = useLoadMoreSentinel({
    enabled: canLoadMore,
    onReachEnd: onLoadMore,
  });
  const [internalSortByTab, setInternalSortByTab] = useState<
    Record<TTab, TabbedDataTableSortState<TKey>>
  >(() =>
    createTabRecord(tabs, (tab) => {
      const tabColumns = getColumnsForTab(columns, tab.value);
      return {
        key:
          (tab.defaultSort?.key as TKey | undefined) ??
          defaultSort?.key ??
          firstSortableColumnKey(tabColumns),
        direction:
          tab.defaultSort?.direction ?? defaultSort?.direction ?? "desc",
      };
    }),
  );
  const effectiveSortByTab = createTabRecord(tabs, (tab) => {
    const configured =
      controlledSortByTab?.[tab.value] ?? internalSortByTab[tab.value];
    const tabColumns = getColumnsForTab(columns, tab.value);
    if (
      configured &&
      tabColumns.some(
        (column) => column.key === configured.key && column.sortable !== false,
      )
    ) {
      return configured;
    }

    return {
      key:
        (tab.defaultSort?.key as TKey | undefined) ??
        defaultSort?.key ??
        firstSortableColumnKey(tabColumns),
      direction: tab.defaultSort?.direction ?? defaultSort?.direction ?? "desc",
    };
  });
  const activeSort = effectiveSortByTab[activeTab];
  const displayRows = useMemo(() => {
    // When no sorting owner is supplied, this view owns sorting. Product
    // controllers pass onSortChange and keep server-side sorting authoritative.
    if (onSortChange) return activeRows;

    const sortColumn = activeColumns.find(
      (column) => column.key === activeSort.key,
    );
    if (!sortColumn || sortColumn.sortable === false) return activeRows;

    const direction = activeSort.direction === "asc" ? 1 : -1;
    return [...activeRows].sort((left, right) => {
      const leftValue =
        sortColumn.sortValue?.(left, activeTab) ??
        sortColumn.getValue(left, activeTab);
      const rightValue =
        sortColumn.sortValue?.(right, activeTab) ??
        sortColumn.getValue(right, activeTab);
      const difference = (leftValue - rightValue) * direction;
      if (difference !== 0) return difference;
      return String(left.key ?? "").localeCompare(String(right.key ?? ""));
    });
  }, [
    activeColumns,
    activeRows,
    activeSort.direction,
    activeSort.key,
    activeTab,
    onSortChange,
  ]);
  const handleTabChange = (next: TTab) => {
    if (!controlled) setInternalTab(next);
    onValueChange?.(next);
  };
  const handleSortChange = (
    tab: TTab,
    next: TabbedDataTableSortState<TKey>,
  ) => {
    if (onSortChange) {
      onSortChange(tab, next);
      return;
    }
    setInternalSortByTab((previous) => ({ ...previous, [tab]: next }));
  };
  const contentRows =
    state === "error" ? (
      <TableRow>
        <TableCell
          colSpan={1 + activeColumns.length}
          className="h-24 text-center text-destructive"
          role="alert"
        >
          <div className="flex flex-col items-center justify-center gap-2">
            <span>{errorLabel ?? emptyLabel}</span>
            {retryLabel && onRetry ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
              >
                <RotateCwIcon data-icon="inline-start" />
                {retryLabel}
              </Button>
            ) : null}
          </div>
        </TableCell>
      </TableRow>
    ) : (
      <TabbedDataTableRows
        tab={activeTab}
        rows={displayRows}
        columns={activeColumns}
        sort={activeSort}
        source="card"
        rowAdapter={rowAdapter}
        renderLabel={renderLabel}
        progress={progress}
        rowKeyPrefix={rowKeyPrefix}
        getRowKey={getRowKey}
        getRowActive={getRowActive}
        getRowInteractive={getRowInteractive}
        getRowClassName={getRowClassName}
        onRowClick={onRowClick}
        formatNumber={formatNumber}
      />
    );
  const loadMoreSkeletonRows =
    state === "loading-more" && !footer ? (
      <TabbedDataTableSkeletonRows
        count={3}
        colSpan={1 + activeColumns.length}
        keyPrefix={`loading-more-${activeTab}`}
        statusLabel={loadingMoreLabel ?? loadingLabel}
      />
    ) : null;
  const loadMoreSentinelRow = canLoadMore ? (
    <TableRow
      aria-hidden="true"
      className="pointer-events-none h-px border-0 hover:bg-transparent"
    >
      <TableCell
        colSpan={1 + activeColumns.length}
        className="h-px border-0 p-0"
      >
        <div ref={setLoadMoreSentinel} className="h-px" />
      </TableCell>
    </TableRow>
  ) : null;

  return (
    <TabbedScrollMaskCard
      value={activeTab}
      onValueChange={handleTabChange}
      tabs={tabs}
      headerRight={headerRight}
      headerHidden={headerHidden}
      className={className}
      tabsListClassName={tabsListClassName}
      tabTriggerClassName={tabTriggerClassName}
      viewportClassName={viewportClassName}
      syncKey={syncKey ?? `${activeTab}:${activeRows.length}`}
    >
      <DataTableSwitch
        loading={state === "loading"}
        hasContent={
          state === "ready" || state === "loading-more" || state === "error"
        }
        loadingLabel={loadingLabel}
        emptyLabel={emptyLabel}
        colSpan={1 + activeColumns.length}
        header={
          <TabbedDataTableHeader
            tabs={tabs}
            tab={activeTab}
            columns={activeColumns}
            sort={activeSort}
            labelColumnLabel={labelColumnLabel}
            sortActionLabel={sortActionLabel}
            onSortChange={handleSortChange}
          />
        }
        rows={contentRows}
        loadingRows={loadingRows}
        footer={
          state === "ready" || state === "loading-more" ? (
            <>
              {footer}
              {loadMoreSkeletonRows}
              {loadMoreSentinelRow}
            </>
          ) : null
        }
        // Keep the table instance mounted while rows are appended. The row
        // list animates individual additions; changing this key on row count
        // would crossfade the entire table when a load-more request completes.
        contentKey={contentKey ?? activeTab}
        animate={animate}
      />
    </TabbedScrollMaskCard>
  );
}
