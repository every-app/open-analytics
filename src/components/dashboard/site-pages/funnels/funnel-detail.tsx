import { AutoResizer } from "@insightflare/ui/auto-resizer";
import { AutoTransition } from "@insightflare/ui/auto-transition";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@insightflare/ui/card";
import type { MetricSummaryItem } from "@insightflare/ui/metric-summary-grid";
import { MetricSummaryGrid } from "@insightflare/ui/metric-summary-grid";
import { Skeleton } from "@insightflare/ui/skeleton";

import { DetailCloseButton } from "@/components/dashboard/site-pages/common/detail-close-button";
import { EditDeleteActions } from "@/components/dashboard/site-pages/common/edit-delete-actions";
import {
  intlLocale,
  numberFormat,
  percentFormat,
} from "@/lib/dashboard/format";
import type {
  FunnelAnalysis,
  FunnelAnalysisStep,
  FunnelDefinition,
  FunnelDetailData,
} from "@/lib/dashboard-api/client/edge";
import type { Locale } from "@/lib/i18n/config";
import type { AppMessages } from "@/lib/i18n/messages";

import {
  FunnelChangeRateInline,
  funnelComparisonChange,
  funnelConvertedLabel,
  type FunnelDescriptionMessages,
  funnelMetricKey,
  funnelMetricLabel,
  funnelMetricValue,
  funnelStartingLabel,
  funnelStepLabel,
} from "./funnel-visualization";
function updatedLabel(
  locale: Locale,
  labels: AppMessages["funnels"],
  timestampSeconds: number,
): string {
  const date = new Date(timestampSeconds * 1000);
  if (!Number.isFinite(date.getTime())) return labels.updated;
  // "Nov 9", with the year only when it isn't this year (OpenSEO's style).
  const thisYear = date.getFullYear() === new Date().getFullYear();
  return `${labels.updated} ${new Intl.DateTimeFormat(intlLocale(locale), {
    month: "short",
    day: "numeric",
    year: thisYear ? undefined : "numeric",
  }).format(date)}`;
}
function FunnelStepValue({
  locale,
  value,
  comparisonChange,
  loading,
  comparisonLoading,
  hasComparison,
}: {
  readonly locale: Locale;
  readonly value: string;
  readonly comparisonChange: number | null;
  readonly loading: boolean;
  readonly comparisonLoading: boolean;
  readonly hasComparison: boolean;
}) {
  const showComparison =
    hasComparison && (comparisonLoading || comparisonChange !== null);

  return (
    <AutoResizer className="mt-1 min-w-0" duration={0.2}>
      <div className="min-w-0">
        <AutoTransition
          initial={false}
          transitionKey={loading ? "loading" : value}
          duration={0.18}
          type="fade"
          presenceMode="wait"
          className="min-h-4"
        >
          {loading ? (
            <Skeleton key="loading" className="h-4 w-14" />
          ) : (
            <p
              key="ready"
              className="text-sm font-medium text-foreground tabular-nums"
            >
              {value}
            </p>
          )}
        </AutoTransition>
        {showComparison ? (
          <AutoTransition
            initial={false}
            transitionKey={
              comparisonLoading
                ? "comparison-loading"
                : String(comparisonChange)
            }
            duration={0.18}
            type="fade"
            presenceMode="wait"
            className="mt-1 min-h-4"
          >
            {comparisonLoading ? (
              <Skeleton key="comparison-loading" className="h-4 w-14" />
            ) : (
              <FunnelChangeRateInline
                key="comparison-ready"
                value={comparisonChange}
                locale={locale}
              />
            )}
          </AutoTransition>
        ) : null}
      </div>
    </AutoResizer>
  );
}
function FunnelStepRow({
  locale,
  labels,
  descriptionMessages,
  funnelStep,
  analysisStep,
  comparisonAnalysisStep,
  index,
  metric,
  loading = false,
  comparisonLoading = false,
}: {
  readonly locale: Locale;
  readonly labels: AppMessages["funnels"];
  readonly descriptionMessages: FunnelDescriptionMessages;
  readonly funnelStep: FunnelDefinition["steps"][number];
  readonly analysisStep?: FunnelAnalysisStep;
  readonly comparisonAnalysisStep?: FunnelAnalysisStep;
  readonly index: number;
  readonly metric: "sessions" | "visitors";
  readonly loading?: boolean;
  readonly comparisonLoading?: boolean;
}) {
  const stepRate = analysisStep?.progression.stepConversionRate ?? 0;
  const conversionRate = analysisStep?.progression.conversionRate ?? 0;
  const dropOffCount = analysisStep?.progression.dropOffCount ?? 0;
  const secondaryMetric = metric === "sessions" ? "visitors" : "sessions";
  const primaryCount = analysisStep?.progression.count ?? 0;
  const secondaryCount = analysisStep
    ? funnelMetricValue(analysisStep, secondaryMetric)
    : 0;
  const comparisonPrimaryCount = comparisonAnalysisStep
    ? funnelMetricValue(comparisonAnalysisStep, metric)
    : undefined;
  const comparisonSecondaryCount = comparisonAnalysisStep
    ? funnelMetricValue(comparisonAnalysisStep, secondaryMetric)
    : undefined;
  const comparisonStepRate =
    comparisonAnalysisStep?.progression.stepConversionRate;
  const comparisonDropOffCount =
    comparisonAnalysisStep?.progression.dropOffCount;
  const width =
    conversionRate <= 0
      ? "0%"
      : `${Math.max(2, Math.min(100, conversionRate * 100))}%`;
  const comparisonConversionRate =
    comparisonAnalysisStep?.progression.conversionRate ?? 0;
  const comparisonWidth =
    comparisonConversionRate <= 0
      ? "0%"
      : `${Math.max(2, Math.min(100, comparisonConversionRate * 100))}%`;
  const hasComparison = comparisonLoading || Boolean(comparisonAnalysisStep);

  return (
    <div className="block w-full min-w-0 border-b last:border-b-0">
      <div className="flex min-w-0 gap-3 px-[var(--o-pad,20px)] py-4">
        {/* The step's number, as Optic counts: a small counter. */}
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[var(--o-fill,var(--muted))] text-xs leading-none font-semibold text-muted-foreground shadow-[inset_0_0_0_1px_var(--o-line-2,transparent)] tabular-nums">
          {numberFormat(locale, index + 1)}
        </span>
        <div className="grid min-w-0 flex-1 gap-x-8 gap-y-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0 space-y-2">
            <AutoTransition
              initial={false}
              transitionKey={loading ? "loading" : funnelStep.id}
              duration={0.18}
              type="fade"
              presenceMode="wait"
              className="h-5 min-w-0"
            >
              {loading ? (
                <Skeleton key="loading" className="h-5 w-[min(22rem,72%)]" />
              ) : (
                <div
                  key="ready"
                  className="flex min-w-0 flex-wrap items-center gap-2"
                >
                  <span className="min-w-0 break-words font-medium">
                    {funnelStepLabel(funnelStep, descriptionMessages)}
                  </span>
                </div>
              )}
            </AutoTransition>
            <AutoResizer className="min-w-0" duration={0.2}>
              <div className={hasComparison ? "space-y-1" : undefined}>
                <AutoTransition
                  initial={false}
                  transitionKey={loading ? "loading" : width}
                  duration={0.18}
                  type="fade"
                  presenceMode="wait"
                  className="h-2 overflow-hidden rounded-full bg-[var(--o-fill,var(--muted))]"
                >
                  {loading ? (
                    <Skeleton key="loading" className="h-full w-full" />
                  ) : (
                    <div
                      key="ready"
                      className="h-full rounded-full bg-[var(--chart-1)] transition-[width] motion-reduce:transition-none"
                      style={{ width }}
                    />
                  )}
                </AutoTransition>
                {hasComparison ? (
                  <AutoTransition
                    initial={false}
                    transitionKey={
                      comparisonLoading
                        ? "comparison-loading"
                        : comparisonConversionRate
                    }
                    duration={0.18}
                    type="fade"
                    presenceMode="wait"
                    className="h-1 overflow-hidden rounded-full bg-[var(--o-fill,var(--muted))]"
                  >
                    {comparisonLoading ? (
                      <Skeleton
                        key="comparison-loading"
                        className="h-full w-full"
                      />
                    ) : comparisonAnalysisStep ? (
                      <div
                        key="comparison-ready"
                        className="h-full rounded-full bg-[var(--chart-secondary)] transition-[width] motion-reduce:transition-none"
                        style={{ width: comparisonWidth }}
                      />
                    ) : (
                      <div
                        key="comparison-empty"
                        className="h-full w-0"
                        aria-hidden="true"
                      />
                    )}
                  </AutoTransition>
                ) : null}
              </div>
            </AutoResizer>
          </div>
          {/* Four figures: two up on a phone, in a row beside the bar on a
              wide screen, each label on one line. */}
          <div className="grid min-w-0 grid-cols-2 gap-x-6 gap-y-3 text-xs sm:grid-cols-[repeat(4,auto)] sm:justify-start [&_p:first-child]:whitespace-nowrap">
            <div>
              <p className="text-muted-foreground">
                {funnelMetricLabel(labels, metric)}
              </p>
              <FunnelStepValue
                locale={locale}
                value={numberFormat(locale, primaryCount)}
                comparisonChange={funnelComparisonChange(
                  primaryCount,
                  comparisonPrimaryCount,
                )}
                loading={loading}
                comparisonLoading={comparisonLoading}
                hasComparison={hasComparison}
              />
            </div>
            <div>
              <p className="text-muted-foreground">
                {funnelMetricLabel(labels, secondaryMetric)}
              </p>
              <FunnelStepValue
                locale={locale}
                value={numberFormat(locale, secondaryCount)}
                comparisonChange={funnelComparisonChange(
                  secondaryCount,
                  comparisonSecondaryCount,
                )}
                loading={loading}
                comparisonLoading={comparisonLoading}
                hasComparison={hasComparison}
              />
            </div>
            <div>
              <p className="text-muted-foreground">{labels.stepConversion}</p>
              <FunnelStepValue
                locale={locale}
                value={percentFormat(locale, stepRate)}
                comparisonChange={funnelComparisonChange(
                  stepRate,
                  comparisonStepRate,
                )}
                loading={loading}
                comparisonLoading={comparisonLoading}
                hasComparison={hasComparison}
              />
            </div>
            <div>
              <p className="text-muted-foreground">{labels.dropOff}</p>
              <FunnelStepValue
                locale={locale}
                value={numberFormat(locale, dropOffCount)}
                comparisonChange={funnelComparisonChange(
                  dropOffCount,
                  comparisonDropOffCount,
                )}
                loading={loading}
                comparisonLoading={comparisonLoading}
                hasComparison={hasComparison}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
function FunnelDetailContent({
  locale,
  labels,
  descriptionMessages,
  payload,
  comparisonAnalysis,
  comparisonLabel,
  comparisonLoading,
  loading,
  canManage,
  onEdit,
  onDelete,
}: {
  readonly locale: Locale;
  readonly labels: AppMessages["funnels"];
  readonly descriptionMessages: FunnelDescriptionMessages;
  readonly payload: FunnelDetailData;
  readonly comparisonAnalysis?: FunnelAnalysis;
  readonly comparisonLabel?: string;
  readonly comparisonLoading: boolean;
  readonly loading: boolean;
  readonly canManage: boolean;
  readonly onEdit: (funnel: FunnelDefinition) => void;
  readonly onDelete: (funnel: FunnelDefinition) => void;
}) {
  const { funnel, analysis } = payload.data;
  const firstStep =
    analysis.steps.find((step) => step.stepId === funnel.steps[0]?.id) ??
    analysis.steps[0];
  const lastStep =
    analysis.steps.find((step) => step.stepId === funnel.steps.at(-1)?.id) ??
    analysis.steps.at(-1);
  const metric = funnelMetricKey(analysis.progressionScope);
  const secondaryMetric = metric === "sessions" ? "visitors" : "sessions";
  const startingCount = firstStep?.progression.count ?? 0;
  const convertedCount = lastStep?.progression.count ?? 0;
  const overallConversionRate =
    startingCount > 0 ? convertedCount / startingCount : 0;
  const secondaryStartingCount = firstStep
    ? funnelMetricValue(firstStep, secondaryMetric)
    : 0;
  const secondaryConvertedCount = lastStep
    ? funnelMetricValue(lastStep, secondaryMetric)
    : 0;
  const largestDropOffStep =
    analysis.summary.largestDropOffStepIndex === null
      ? undefined
      : analysis.steps[analysis.summary.largestDropOffStepIndex];
  const comparisonSummary = comparisonAnalysis
    ? comparisonAnalysis.summary
    : undefined;
  const comparisonSteps = comparisonAnalysis?.steps ?? [];
  const comparisonFirstStep =
    comparisonSteps.find((step) => step.stepId === funnel.steps[0]?.id) ??
    comparisonSteps[0];
  const comparisonLastStep =
    comparisonSteps.find((step) => step.stepId === funnel.steps.at(-1)?.id) ??
    comparisonSteps.at(-1);
  const comparisonStartingCount = comparisonFirstStep
    ? funnelMetricValue(comparisonFirstStep, metric)
    : 0;
  const comparisonConvertedCount = comparisonLastStep
    ? funnelMetricValue(comparisonLastStep, metric)
    : 0;
  const comparisonLargestDropOffStep =
    comparisonSummary?.largestDropOffStepIndex === null ||
    comparisonSummary?.largestDropOffStepIndex === undefined
      ? undefined
      : comparisonSteps[comparisonSummary.largestDropOffStepIndex];
  const largestDropOffMatches = Boolean(
    largestDropOffStep &&
    comparisonLargestDropOffStep &&
    largestDropOffStep.stepId === comparisonLargestDropOffStep.stepId,
  );
  const makeChange = (value: number | null | undefined) =>
    value === null || value === undefined || !comparisonLabel
      ? undefined
      : {
          value: `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`,
          direction: value >= 0 ? ("up" as const) : ("down" as const),
          tone: value >= 0 ? ("positive" as const) : ("negative" as const),
        };
  const comparisonDetail = (value: string) =>
    comparisonLabel && comparisonAnalysis
      ? `${comparisonLabel}: ${value}`
      : undefined;
  const metricItems: MetricSummaryItem[] = [
    {
      id: "overall-conversion",
      label: labels.overallConversion,
      value: percentFormat(locale, overallConversionRate),
      detail:
        comparisonDetail(
          percentFormat(locale, comparisonSummary?.overallConversionRate ?? 0),
        ) ??
        `${numberFormat(locale, convertedCount)} / ${numberFormat(locale, startingCount)} ${funnelMetricLabel(labels, metric)}`,
      change: makeChange(
        funnelComparisonChange(
          overallConversionRate,
          comparisonSummary?.overallConversionRate,
        ),
      ),
      detailLoading: comparisonLoading && Boolean(comparisonLabel),
      loading,
    },
    {
      id: "starting-count",
      label: funnelStartingLabel(labels, metric),
      value: numberFormat(locale, startingCount),
      detail:
        comparisonDetail(numberFormat(locale, comparisonStartingCount)) ??
        (firstStep
          ? `${numberFormat(locale, secondaryStartingCount)} ${funnelMetricLabel(labels, secondaryMetric)}`
          : "0"),
      change: makeChange(
        funnelComparisonChange(startingCount, comparisonStartingCount),
      ),
      detailLoading: comparisonLoading && Boolean(comparisonLabel),
      loading,
    },
    {
      id: "converted-count",
      label: funnelConvertedLabel(labels, metric),
      value: numberFormat(locale, convertedCount),
      detail:
        comparisonDetail(numberFormat(locale, comparisonConvertedCount)) ??
        (lastStep
          ? `${numberFormat(locale, secondaryConvertedCount)} ${funnelMetricLabel(labels, secondaryMetric)}`
          : labels.noDropOff),
      change: makeChange(
        funnelComparisonChange(convertedCount, comparisonConvertedCount),
      ),
      detailLoading: comparisonLoading && Boolean(comparisonLabel),
      loading,
    },
    {
      id: "largest-drop-off",
      label: labels.largestDropOff,
      value: largestDropOffStep
        ? numberFormat(locale, largestDropOffStep.progression.dropOffCount)
        : labels.noDropOff,
      detail:
        comparisonDetail(
          comparisonLargestDropOffStep
            ? `${funnelStepLabel(funnel.steps[comparisonLargestDropOffStep.index]!, descriptionMessages)} ${percentFormat(locale, comparisonLargestDropOffStep.progression.dropOffRate)}`
            : labels.noDropOff,
        ) ??
        (largestDropOffStep
          ? `${funnelStepLabel(funnel.steps[largestDropOffStep.index]!, descriptionMessages)} ${percentFormat(locale, largestDropOffStep.progression.dropOffRate)}`
          : labels.noDropOff),
      change: largestDropOffMatches
        ? makeChange(
            funnelComparisonChange(
              largestDropOffStep?.progression.dropOffCount,
              comparisonLargestDropOffStep?.progression.dropOffCount,
            ),
          )
        : undefined,
      detailLoading: comparisonLoading && Boolean(comparisonLabel),
      loading,
    },
  ];

  return (
    <div className="min-w-0 space-y-6 p-4 md:p-6">
      {/* On phones the × stays beside the title, and Edit and ⋯ go under it. */}
      <div className="flex min-w-0 flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <AutoTransition
              initial={false}
              transitionKey={loading ? "loading" : funnel.name}
              duration={0.18}
              type="fade"
              presenceMode="wait"
              className="h-7 min-w-0 flex-1"
            >
              {loading ? (
                <Skeleton key="loading" className="h-7 w-56 max-w-full" />
              ) : (
                <h2 key="ready" className="truncate text-xl font-semibold">
                  {funnel.name}
                </h2>
              )}
            </AutoTransition>
          </div>
          <AutoTransition
            initial={false}
            transitionKey={loading ? "loading" : funnel.updatedAt}
            duration={0.18}
            type="fade"
            presenceMode="wait"
            className="h-5"
          >
            {loading ? (
              <Skeleton key="loading" className="h-4 w-44" />
            ) : (
              <p key="ready" className="text-sm text-muted-foreground">
                {updatedLabel(locale, labels, funnel.updatedAt)}
              </p>
            )}
          </AutoTransition>
        </div>
        {canManage ? (
          <EditDeleteActions
            className="max-md:order-last max-md:w-full max-md:justify-start"
            labels={labels}
            disabled={loading}
            onEdit={() => onEdit(funnel)}
            onDelete={() => onDelete(funnel)}
          />
        ) : null}
        <DetailCloseButton label={labels.close} />
      </div>

      <MetricSummaryGrid items={metricItems} />

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{labels.stepsLabel}</CardTitle>
        </CardHeader>
        <CardContent className="px-0 py-0">
          {funnel.steps.map((step, index) => (
            <FunnelStepRow
              key={step.id}
              locale={locale}
              labels={labels}
              descriptionMessages={descriptionMessages}
              funnelStep={step}
              analysisStep={
                analysis.steps.find(
                  (analysisStep) => analysisStep.stepId === step.id,
                ) ?? analysis.steps[index]
              }
              comparisonAnalysisStep={comparisonAnalysis?.steps.find(
                (analysisStep) => analysisStep.stepId === step.id,
              )}
              index={index}
              metric={metric}
              loading={loading}
              comparisonLoading={comparisonLoading}
            />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
function FunnelDetailSkeleton({
  labels,
  funnel,
}: {
  labels: AppMessages["funnels"];
  funnel?: FunnelDefinition;
}) {
  const metric = funnel ? funnelMetricKey(funnel.progressionScope) : "sessions";

  return (
    <div className="min-w-0 space-y-6 p-4 md:p-6">
      <div className="flex min-w-0 items-start gap-x-4">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-7 w-56 max-w-full" />
          <Skeleton className="h-4 w-44" />
        </div>
        <DetailCloseButton label={labels.close} />
      </div>
      <MetricSummaryGrid
        items={[
          {
            id: "overall-conversion",
            label: labels.overallConversion,
            value: "",
            detail: "",
            loading: true,
          },
          {
            id: "starting-count",
            label: funnelStartingLabel(labels, metric),
            value: "",
            detail: "",
            loading: true,
          },
          {
            id: "converted-count",
            label: funnelConvertedLabel(labels, metric),
            value: "",
            detail: "",
            loading: true,
          },
          {
            id: "largest-drop-off",
            label: labels.largestDropOff,
            value: "",
            detail: "",
            loading: true,
          },
        ]}
      />
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>
            <Skeleton className="h-5 w-16" />
          </CardTitle>
          <Skeleton className="h-4 w-64 max-w-full" />
        </CardHeader>
        <CardContent className="px-0 py-0">
          <div className="flex min-w-0 gap-3 border-b px-[var(--o-pad,20px)] py-4">
            <Skeleton className="size-5 shrink-0 rounded-full" />
            <div className="grid min-w-0 flex-1 gap-x-8 gap-y-3 lg:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0 space-y-2">
                <Skeleton className="h-5 w-[min(22rem,72%)]" />
                <Skeleton className="h-2 w-full rounded-full" />
              </div>
              <div className="grid min-w-0 grid-cols-2 gap-x-6 gap-y-3 text-xs sm:grid-cols-[repeat(4,auto)] sm:justify-start">
                <div className="space-y-1">
                  <span className="text-muted-foreground">
                    {labels.sessions}
                  </span>
                  <Skeleton className="h-4 w-14" />
                </div>
                <div className="space-y-1">
                  <span className="text-muted-foreground">
                    {labels.visitors}
                  </span>
                  <Skeleton className="h-4 w-14" />
                </div>
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-4 w-14" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
export function FunnelDetail({
  locale,
  labels,
  descriptionMessages,
  payload,
  comparisonAnalysis,
  comparisonLabel,
  comparisonLoading = false,
  funnel,
  loading,
  error = false,
  canManage,
  onEdit,
  onDelete,
}: {
  readonly locale: Locale;
  readonly labels: AppMessages["funnels"];
  readonly descriptionMessages: FunnelDescriptionMessages;
  readonly payload?: FunnelDetailData;
  readonly comparisonAnalysis?: FunnelAnalysis;
  readonly comparisonLabel?: string;
  readonly comparisonLoading?: boolean;
  readonly funnel?: FunnelDefinition;
  readonly loading: boolean;
  readonly error?: boolean;
  readonly canManage: boolean;
  readonly onEdit: (funnel: FunnelDefinition) => void;
  readonly onDelete: (funnel: FunnelDefinition) => void;
}) {
  if (!payload && error) {
    return (
      <Card className="m-4 min-w-0 md:m-6">
        <CardContent className="flex min-h-56 flex-col items-center justify-center gap-2 text-center">
          <p className="font-medium">{labels.detailLoadError}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <AutoTransition
      initial={false}
      transitionKey={payload ? "ready" : "loading"}
      duration={0.18}
      type="fade"
      presenceMode="wait"
      className="min-w-0"
    >
      {payload ? (
        <FunnelDetailContent
          locale={locale}
          labels={labels}
          descriptionMessages={descriptionMessages}
          payload={payload}
          comparisonAnalysis={comparisonAnalysis}
          comparisonLabel={comparisonLabel}
          comparisonLoading={comparisonLoading}
          loading={loading}
          canManage={canManage}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ) : (
        <FunnelDetailSkeleton labels={labels} funnel={funnel} />
      )}
    </AutoTransition>
  );
}
