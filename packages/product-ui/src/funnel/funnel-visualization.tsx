import { AutoResizer } from "@insightflare/ui/auto-resizer";
import { AutoTransition } from "@insightflare/ui/auto-transition";
import { Skeleton } from "@insightflare/ui/skeleton";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";

import {
  numberFormat,
  percentFormat,
  signedPercentFormat,
} from "../number-format";

export interface FunnelVisualizationLabels {
  readonly overallConversion: string;
  readonly converted: string;
}

export interface FunnelStepMetrics {
  readonly conversionRate: number;
  readonly dropOffRate: number;
}

export interface FunnelVisualizationStepDefinition {
  readonly id: string;
  readonly label: string;
}

export interface FunnelVisualizationReadyStep extends FunnelVisualizationStepDefinition {
  readonly metrics?: FunnelStepMetrics;
}

export interface FunnelVisualizationSummary {
  readonly overallConversionRate: number;
  readonly convertedProgressions: number;
  readonly totalProgressions: number;
}

export type FunnelComparisonState =
  | { readonly state: "loading" }
  | {
      readonly state: "ready";
      readonly steps: ReadonlyArray<FunnelVisualizationReadyStep>;
      readonly summary?: FunnelVisualizationSummary;
    };

interface FunnelVisualizationBaseProps {
  readonly locale: string;
  readonly labels: FunnelVisualizationLabels;
  readonly comparison?: FunnelComparisonState;
}

export type FunnelVisualizationProps =
  | (FunnelVisualizationBaseProps & {
      readonly state: "loading";
      readonly steps: ReadonlyArray<FunnelVisualizationStepDefinition>;
    })
  | (FunnelVisualizationBaseProps & {
      readonly state: "ready";
      readonly steps: ReadonlyArray<FunnelVisualizationReadyStep>;
      readonly summary?: FunnelVisualizationSummary;
    });

export interface FunnelChangeRateInlineProps {
  readonly value: number | null;
  readonly locale?: string;
}

export function funnelComparisonChange(
  current?: number,
  comparison?: number,
): number | null {
  const currentValue = Number(current);
  const comparisonValue = Number(comparison);
  if (
    !Number.isFinite(currentValue) ||
    !Number.isFinite(comparisonValue) ||
    comparisonValue === 0
  ) {
    return null;
  }
  return ((currentValue - comparisonValue) / comparisonValue) * 100;
}

function formatChangeRate(locale: string, value: number | null): string | null {
  if (value === null) return null;
  return signedPercentFormat(locale, value);
}

function changeRateClass(value: number | null): string {
  if (value === null) return "text-muted-foreground";
  return value >= 0 ? "text-success" : "text-destructive";
}

export function FunnelChangeRateInline({
  value,
  locale = "en-US",
}: FunnelChangeRateInlineProps) {
  if (value === null) return null;
  const Icon = value >= 0 ? ArrowUpIcon : ArrowDownIcon;
  return (
    // Only the arrow takes the colour, as on the dashboard.
    <span className="inline-flex shrink-0 items-center gap-0.5 text-xs leading-4 text-muted-foreground tabular-nums">
      <Icon aria-hidden className={`size-3 ${changeRateClass(value)}`} />
      {formatChangeRate(locale, value)}
    </span>
  );
}

export function FunnelVisualization(props: FunnelVisualizationProps) {
  const { state, locale, labels, comparison } = props;
  const loading = state === "loading";
  const currentSummary = state === "ready" ? props.summary : undefined;
  const currentSteps: ReadonlyArray<FunnelVisualizationReadyStep> =
    state === "ready"
      ? props.steps
      : props.steps.map((step) => ({ ...step, metrics: undefined }));
  const comparisonSteps =
    comparison?.state === "ready" ? comparison.steps : undefined;
  const comparisonSummary =
    comparison?.state === "ready" ? comparison.summary : undefined;
  const comparisonLoading = comparison?.state === "loading";
  const hasComparison = Boolean(comparison);
  const overallComparisonChange = funnelComparisonChange(
    currentSummary?.overallConversionRate,
    comparisonSummary?.overallConversionRate,
  );
  const convertedProgressions = currentSummary?.convertedProgressions ?? 0;
  const totalProgressions = currentSummary?.totalProgressions ?? 0;

  return (
    <div className="min-w-0 space-y-4">
      <AutoResizer className="min-w-0" duration={0.2}>
        <AutoTransition
          initial={false}
          transitionKey={
            loading || !currentSummary
              ? "loading"
              : `${currentSummary.overallConversionRate}:${convertedProgressions}/${totalProgressions}`
          }
          duration={0.18}
          type="fade"
          presenceMode="wait"
          className="min-h-7"
        >
          {loading || !currentSummary ? (
            <Skeleton key="loading" className="h-7 w-52 max-w-full" />
          ) : (
            <div
              key="ready"
              className="flex min-w-0 flex-wrap items-baseline gap-x-5 gap-y-1 text-xs text-muted-foreground"
            >
              <span className="inline-flex items-baseline gap-x-2">
                <span className="text-xl font-semibold leading-7 text-foreground tabular-nums">
                  {percentFormat(locale, currentSummary.overallConversionRate)}
                </span>
                <span>{labels.overallConversion}</span>
              </span>
              <span className="inline-flex items-baseline gap-x-2">
                <span className="text-lg font-semibold leading-7 text-muted-foreground tabular-nums">
                  {numberFormat(locale, convertedProgressions)}/
                  {numberFormat(locale, totalProgressions)}
                </span>
                <span>{labels.converted}</span>
              </span>
            </div>
          )}
        </AutoTransition>
        {hasComparison ? (
          <AutoTransition
            initial={false}
            transitionKey={
              comparisonLoading
                ? "comparison-loading"
                : String(overallComparisonChange)
            }
            duration={0.18}
            type="fade"
            presenceMode="wait"
            className="mt-1 min-h-4"
          >
            {comparisonLoading ? (
              <Skeleton key="comparison-loading" className="h-4 w-20" />
            ) : (
              <FunnelChangeRateInline
                key="comparison-ready"
                value={overallComparisonChange}
                locale={locale}
              />
            )}
          </AutoTransition>
        ) : null}
      </AutoResizer>
      {currentSteps.map((step, index) => {
        const currentMetrics = step.metrics;
        const comparisonMetrics = comparisonSteps?.find(
          (comparisonStep) => comparisonStep.id === step.id,
        )?.metrics;
        const rate = currentMetrics?.conversionRate ?? 0;
        const barRate = Math.max(0, Math.min(1, rate));
        const comparisonRate = comparisonMetrics?.conversionRate ?? 0;
        const comparisonBarRate = Math.max(0, Math.min(1, comparisonRate));
        const dropOffRate = Math.max(
          0,
          Math.min(1, currentMetrics?.dropOffRate ?? 0),
        );
        const dropOffLabel =
          index === 0 ? "—" : `-${percentFormat(locale, dropOffRate)}`;
        const comparisonHasStep = Boolean(comparisonMetrics);

        return (
          <div key={step.id} className="min-w-0 space-y-2">
            <div className="grid min-w-0 grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-x-3 text-sm">
              <span className="grid size-5 place-items-center rounded-full bg-[var(--o-fill,var(--muted))] text-xs leading-none font-semibold text-muted-foreground shadow-[inset_0_0_0_1px_var(--o-line-2,transparent)] tabular-nums">
                {numberFormat(locale, index + 1)}
              </span>
              <div className="min-w-0 space-y-2">
                <div className="flex min-w-0 items-start gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <AutoTransition
                      initial={false}
                      transitionKey={loading ? "loading" : step.id}
                      duration={0.18}
                      type="fade"
                      presenceMode="wait"
                      className="h-5 min-w-0 flex-1"
                    >
                      {loading ? (
                        <Skeleton
                          key="loading"
                          className="h-5 w-[min(22rem,72%)]"
                        />
                      ) : (
                        <span
                          key="ready"
                          className="block min-w-0 truncate font-medium"
                        >
                          {step.label}
                        </span>
                      )}
                    </AutoTransition>
                  </div>
                  <AutoTransition
                    initial={false}
                    transitionKey={loading ? "loading" : rate}
                    duration={0.18}
                    type="fade"
                    presenceMode="wait"
                    className="h-5 shrink-0"
                  >
                    {loading ? (
                      <Skeleton key="loading" className="h-5 w-16" />
                    ) : (
                      <span
                        key="ready"
                        className="shrink-0 text-xs leading-5 text-muted-foreground tabular-nums"
                      >
                        {dropOffLabel}
                      </span>
                    )}
                  </AutoTransition>
                </div>
                <div className={hasComparison ? "space-y-1" : undefined}>
                  {/* The bar, then its rate in a column of its own, so
                      every step's rate lines up and a full bar keeps it. */}
                  <div className="flex h-4 items-center gap-3">
                    <AutoTransition
                      initial={false}
                      transitionKey={loading ? "loading" : rate}
                      duration={0.18}
                      type="fade"
                      presenceMode="wait"
                      className="relative h-2 min-w-0 flex-1"
                    >
                      {loading ? (
                        <Skeleton
                          key="loading"
                          className="h-2 w-full rounded-full"
                        />
                      ) : (
                        <div
                          key="ready"
                          className="relative h-2 w-full overflow-hidden rounded-full bg-[var(--o-fill,var(--muted))]"
                        >
                          <div
                            className="absolute inset-y-0 left-0 rounded-full bg-[var(--chart-1)] transition-[width] motion-reduce:transition-none"
                            style={{
                              width:
                                barRate <= 0
                                  ? "0%"
                                  : `${Math.max(2, barRate * 100)}%`,
                            }}
                          />
                        </div>
                      )}
                    </AutoTransition>
                    <span className="w-12 shrink-0 text-right text-xs leading-4 text-muted-foreground tabular-nums">
                      {loading ? null : percentFormat(locale, barRate)}
                    </span>
                  </div>
                  {hasComparison ? (
                    <AutoTransition
                      initial={false}
                      transitionKey={
                        comparisonLoading
                          ? "comparison-loading"
                          : String(comparisonRate)
                      }
                      duration={0.18}
                      type="fade"
                      presenceMode="wait"
                      className="relative mr-15 h-1 overflow-hidden rounded-full bg-[var(--o-fill,var(--muted))]"
                    >
                      {comparisonLoading ? (
                        <Skeleton
                          key="comparison-loading"
                          className="h-full w-full"
                        />
                      ) : !comparisonHasStep ? (
                        <div
                          key="comparison-empty"
                          className="h-full w-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <div
                          key="comparison-ready"
                          className="h-full rounded-full bg-[var(--chart-secondary)] transition-[width] motion-reduce:transition-none"
                          style={{
                            width:
                              comparisonBarRate <= 0
                                ? "0%"
                                : `${Math.max(2, comparisonBarRate * 100)}%`,
                          }}
                        />
                      )}
                    </AutoTransition>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
