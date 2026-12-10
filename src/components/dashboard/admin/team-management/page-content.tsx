import { Button } from "@insightflare/ui/button";
import { GlobeHemisphereWestIcon, PlusIcon } from "@phosphor-icons/react";

import { CreateSiteDialog } from "@/components/dashboard/admin/create-site-dialog";
import { AppPageHead } from "@/components/dashboard/shell/page-head";
import { Panel, SectionMessage } from "@/components/optic";

import { useTeamManagementContext } from "./context";
import { GetStartedCard } from "./get-started-card";
import { TeamManagementSitesPanel } from "./sites-panel";

/**
 * All sites. Before the first site it's one first-run message (Optic's
 * page-sized SectionMessage) that the organization's admins add a site from.
 */
export function TeamManagementPageContent() {
  const {
    activeTeam,
    canManageSites,
    createSiteDialogOpen,
    dashboardSites,
    isPageDataLoading,
    messages,
    openCreateSiteDialog,
    setCreateSiteDialogOpen,
  } = useTeamManagementContext();
  const copy = messages.getStarted;

  const addSiteButton = canManageSites ? (
    <Button type="button" onClick={openCreateSiteDialog}>
      <PlusIcon aria-hidden />
      {copy.addSite}
    </Button>
  ) : null;
  const createSiteDialog = canManageSites ? (
    <CreateSiteDialog
      open={createSiteDialogOpen}
      onOpenChange={setCreateSiteDialogOpen}
      messages={messages}
      teamId={activeTeam.id}
    />
  ) : null;

  if (!isPageDataLoading && dashboardSites.length === 0) {
    return (
      <div className="oa-stack">
        <AppPageHead title={messages.teamManagement.sites.title} />
        <Panel labelledBy="no-sites-title">
          <SectionMessage
            size="page"
            icon={GlobeHemisphereWestIcon}
            titleId="no-sites-title"
            title={canManageSites ? copy.noSitesTitle : copy.memberNoSitesTitle}
            actions={addSiteButton}
          >
            {canManageSites
              ? copy.noSitesDescription
              : copy.memberNoSitesDescription}
          </SectionMessage>
        </Panel>
        {createSiteDialog}
      </div>
    );
  }

  return (
    <div className="oa-stack">
      <AppPageHead
        title={messages.teamManagement.sites.title}
        actions={addSiteButton}
      />
      {createSiteDialog}
      <GetStartedCard />
      <TeamManagementSitesPanel />
    </div>
  );
}
