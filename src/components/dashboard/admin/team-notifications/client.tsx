import { useEffect, useMemo, useState } from "react";
import { Button } from "@insightflare/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@insightflare/ui/dropdown-menu";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@insightflare/ui/responsive-dialog";
import { Spinner } from "@insightflare/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@insightflare/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@insightflare/ui/tooltip";
import {
  BellIcon,
  DotsThreeIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useAfterMenu } from "@/components/common/use-after-menu";
import { EmailNotSetUp } from "@/components/dashboard/notifications/email-not-set-up";
import {
  btnClass,
  ConfirmAction,
  Note,
  SectionMessage,
  Switch,
} from "@/components/optic";
import {
  SettingsCard,
  SettingsPage,
  SettingsSection,
} from "@/components/settings/settings-section";
import { requestAdminService } from "@/lib/dashboard-api/client/admin-service";
import type {
  NotificationRuleData,
  SiteData,
} from "@/lib/dashboard-api/client/edge";
import { formatI18nTemplate } from "@/lib/i18n/template";
import type { PublicNotificationEmailConfig } from "@/lib/notifications/email-config";
import { cn } from "@/lib/utils";

import {
  browserDefaultTimeZone,
  buildRulePayload,
  EMPTY_FORM,
  inferFormFromRule,
  ruleConditionLabel,
  type RuleFormState,
  siteLabel,
  type TeamNotificationsClientProps,
} from "./model";
import { RuleFormFields } from "./rule-form";
export function TeamNotificationsClient({
  locale,
  messages,
  teamId,
  canManage,
  initialData = null,
}: TeamNotificationsClientProps) {
  const copy = messages.teamManagement.notifications;
  // Without a site there is nothing to report on; only managers can add one.
  const noSitesHint = canManage
    ? copy.addSiteFirst
    : messages.getStarted.memberNoSitesDescription;
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<RuleFormState>(EMPTY_FORM);
  const [deletingRule, setDeletingRule] = useState<NotificationRuleData | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const rulesQueryKey = [
    "dashboard",
    "team-notification-rules",
    teamId,
  ] as const;
  const rulesQuery = useQuery({
    queryKey: rulesQueryKey,
    queryFn: async ({ signal }) => {
      const [rules, sites, emailConfig] = await Promise.all([
        requestAdminService<NotificationRuleData[]>("notification-rules", {
          params: { teamId },
          signal,
        }),
        requestAdminService<SiteData[]>("sites", {
          params: { teamId },
          signal,
        }),
        requestAdminService<PublicNotificationEmailConfig>(
          "notification-email",
          { signal },
        ).catch(() => null),
      ]);
      return {
        rules,
        sites,
        emailConfigured: emailConfig?.enabled ?? null,
      };
    },
    initialData: initialData
      ? {
          rules: initialData.rules,
          sites: initialData.sites,
          emailConfigured: initialData.emailConfigured,
        }
      : undefined,
    initialDataUpdatedAt: initialData?.fetchedAt,
    enabled: typeof window !== "undefined",
  });
  const rules = rulesQuery.data?.rules ?? [];
  const sites = rulesQuery.data?.sites ?? [];
  const emailConfigured = rulesQuery.data?.emailConfigured ?? null;
  const loading = rulesQuery.isPending;

  const siteById = useMemo(
    () => new Map(sites.map((site) => [site.id, site])),
    [sites],
  );
  const enabledCount = useMemo(
    () => rules.filter((rule) => rule.enabled).length,
    [rules],
  );
  const canCreateRule = sites.length > 0;
  const menu = useAfterMenu();

  useEffect(() => {
    if (rulesQuery.isError) toast.error(copy.loadRulesFailed);
  }, [copy.loadRulesFailed, rulesQuery.errorUpdatedAt, rulesQuery.isError]);

  function openCreate() {
    if (!canCreateRule) return;
    setForm({
      ...EMPTY_FORM,
      siteId: sites[0]?.id ?? "",
      timezone: browserDefaultTimeZone(),
    });
    setDialogOpen(true);
  }

  function openEdit(rule: NotificationRuleData) {
    setForm(inferFormFromRule(rule));
    setDialogOpen(true);
  }

  async function saveRule() {
    if (saving) return;
    if (!form.siteId) {
      toast.error(copy.pleaseChooseSite);
      return;
    }
    setSaving(true);
    try {
      const payload = buildRulePayload(copy, form, sites);
      await requestAdminService<NotificationRuleData>("notification-rules", {
        method: form.id ? "PATCH" : "POST",
        body: form.id
          ? { ruleId: form.id, teamId, ...payload }
          : { teamId, ...payload },
      });
      await queryClient.invalidateQueries({ queryKey: rulesQueryKey });
      setDialogOpen(false);
      toast.success(form.id ? copy.ruleUpdated : copy.ruleCreated);
    } catch {
      toast.error(form.id ? copy.updateRuleFailed : copy.createRuleFailed);
    } finally {
      setSaving(false);
    }
  }

  async function toggleRule(rule: NotificationRuleData) {
    try {
      await requestAdminService<NotificationRuleData>("notification-rules", {
        method: "PATCH",
        body: {
          ruleId: rule.id,
          enabled: !rule.enabled,
        },
      });
      await queryClient.invalidateQueries({ queryKey: rulesQueryKey });
    } catch {
      toast.error(copy.updateRuleFailed);
    }
  }

  async function removeRule(rule: NotificationRuleData) {
    setDeleting(true);
    try {
      await requestAdminService<{ id: string; removed: boolean }>(
        "notification-rules",
        {
          method: "DELETE",
          params: { id: rule.id },
        },
      );
      await queryClient.invalidateQueries({ queryKey: rulesQueryKey });
      setDeletingRule(null);
      toast.success(copy.ruleDeleted);
    } catch {
      toast.error(copy.deleteRuleFailed);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SettingsPage
      title={messages.settingsNav.notifications}
      width="wide"
      actions={
        canCreateRule || loading ? (
          <Button type="button" onClick={openCreate} disabled={!canCreateRule}>
            <PlusIcon aria-hidden data-icon="inline-start" />
            {copy.createRule}
          </Button>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              {/* A disabled button can't be hovered, so the span carries the tooltip. */}
              <span tabIndex={0}>
                <Button type="button" disabled>
                  <PlusIcon aria-hidden data-icon="inline-start" />
                  {copy.createRule}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>{noSitesHint}</TooltipContent>
          </Tooltip>
        )
      }
    >
      <SettingsSection
        description={
          rules.length > 0
            ? formatI18nTemplate(copy.enabledCount, {
                count: enabledCount,
                total: rules.length,
              })
            : undefined
        }
      >
        {/* Email is optional on the gateway: reports and alerts still arrive
            in the inbox, and this says what an admin sets. Null is unknown
            (the status couldn't be read) and says nothing. */}
        {!loading && emailConfigured === false ? (
          <div role="status" className="px-[var(--o-pad,20px)] pb-3">
            <Note>
              <EmailNotSetUp messages={messages} />
            </Note>
          </div>
        ) : null}
        <SettingsCard className="divide-y-0">
          {loading ? (
            <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
              <Spinner className="mr-2 size-4" />
              {copy.loadingRules}
            </div>
          ) : rules.length === 0 ? (
            <SectionMessage compact icon={BellIcon} title={copy.empty}>
              {canCreateRule ? undefined : noSitesHint}
            </SectionMessage>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{copy.columns.name}</TableHead>
                  <TableHead className="max-sm:hidden">
                    {copy.columns.type}
                  </TableHead>
                  <TableHead className="max-sm:hidden">
                    {copy.columns.condition}
                  </TableHead>
                  <TableHead>{copy.columns.status}</TableHead>
                  <TableHead>
                    <span className="sr-only">{copy.actions}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((rule) => (
                  <TableRow key={rule.id}>
                    <TableCell className="max-sm:whitespace-normal">
                      <div className="font-medium">{rule.name}</div>
                      <div className="text-muted-foreground text-xs">
                        {siteLabel(siteById, rule.siteId)}
                      </div>
                      {/* On a phone, the type and condition fold in here. */}
                      <div className="text-muted-foreground text-xs sm:hidden">
                        {copy.ruleTypes[rule.type]} ·{" "}
                        {ruleConditionLabel(copy, rule)}
                      </div>
                    </TableCell>
                    <TableCell className="max-sm:hidden">
                      {copy.ruleTypes[rule.type]}
                    </TableCell>
                    <TableCell className="max-sm:hidden">
                      {ruleConditionLabel(copy, rule)}
                    </TableCell>
                    <TableCell>
                      {/* On or off in place, as Optic's settings rows are. */}
                      <Switch
                        checked={rule.enabled}
                        aria-label={`${copy.status.enabled}: ${rule.name}`}
                        onCheckedChange={() => void toggleRule(rule)}
                      />
                    </TableCell>
                    <TableCell className="w-0 text-right last:pr-[calc(var(--o-pad,20px)-6px)]">
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`${copy.moreActions}: ${rule.name}`}
                            className={cn(btnClass("quiet"), "o-icon-btn")}
                          >
                            <DotsThreeIcon aria-hidden weight="bold" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="w-40"
                          onCloseAutoFocus={menu.onCloseAutoFocus}
                        >
                          <DropdownMenuItem
                            onSelect={menu.after(() => openEdit(rule))}
                          >
                            <PencilSimpleIcon aria-hidden />
                            {copy.edit}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={menu.after(() => setDeletingRule(rule))}
                          >
                            <TrashIcon aria-hidden />
                            {copy.delete}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </SettingsCard>
      </SettingsSection>

      <ResponsiveDialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <ResponsiveDialogContent
          className="flex flex-col overflow-hidden p-0"
          desktopClassName="max-h-[min(860px,calc(100vh-1rem))] max-w-2xl"
          drawerClassName="h-[80dvh] max-h-[80dvh]"
        >
          <div className="shrink-0 border-b p-4 sm:p-6">
            {/* The wrapper pads the header, so the title shares the body's
                edge on phones too. */}
            <ResponsiveDialogHeader className="p-0">
              <ResponsiveDialogTitle>
                {form.id ? copy.editRule : copy.createRule}
              </ResponsiveDialogTitle>
              <ResponsiveDialogDescription>
                {copy.dialogDescription}
              </ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
          </div>
          <ResponsiveDialogBody className="flex-1 p-4 sm:p-6">
            <RuleFormFields
              copy={copy}
              locale={locale}
              form={form}
              sites={sites}
              onChange={(patch) =>
                setForm((current) => ({
                  ...current,
                  ...patch,
                }))
              }
            />
          </ResponsiveDialogBody>
          <ResponsiveDialogFooter className="border-t p-4 sm:p-6">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDialogOpen(false)}
              disabled={saving}
            >
              {messages.teamSelect.cancel}
            </Button>
            <Button
              type="button"
              onClick={() => void saveRule()}
              disabled={saving}
            >
              {saving ? <Spinner /> : null}
              {form.id ? copy.saveRule : copy.createRule}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
      {deletingRule ? (
        <ConfirmAction
          title={formatI18nTemplate(copy.deleteConfirm, {
            name: deletingRule.name,
          })}
          confirmLabel={copy.deleteRule}
          cancelLabel={messages.teamSelect.cancel}
          pending={deleting}
          onClose={() => setDeletingRule(null)}
          onConfirm={() => void removeRule(deletingRule)}
        >
          {copy.deleteDescription}
        </ConfirmAction>
      ) : null}
    </SettingsPage>
  );
}
