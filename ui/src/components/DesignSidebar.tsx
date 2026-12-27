import { translateInstant } from "@/i18n";
import type { Issue } from "@paperclipai/shared";
import { Boxes, CircleCheck, CirclePlus, FolderOpen, History, LayoutDashboard, MessageCircle, Package, Repeat, Search, Unplug, Users } from "lucide-react";
import { useCompany } from "@/context/CompanyContext";
import { SidebarAccountMenu } from "./SidebarAccountMenu";
import { SidebarConnectApps } from "./SidebarConnectApps";
import { SidebarCompanyMenu } from "./SidebarCompanyMenu";
import { SidebarNavItem } from "./SidebarNavItem";
import { SidebarSection } from "./SidebarSection";
import { RecentTaskNavItem, recentTaskPathRef } from "./RecentTaskNavItem";
import { TruncatedTextMarqueeProvider } from "./TruncatedText";
import { Button } from "./ui/button";
import { FlyoutAppearanceProvider } from "./ui/flyout";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { useScrollbarWhileScrolling } from "./side-panel/use-scrollbar-while-scrolling";

export type DesignSidebarRecentTask = Pick<Issue, "id" | "companyId" | "identifier" | "title">;

/** Shared staged sidebar. The caller supplies company-scoped recent tasks and actions. */
export function DesignSidebar({ onNewTask, recentTasks = [], open = true }: { onNewTask: () => void; recentTasks?: readonly DesignSidebarRecentTask[]; open?: boolean }) {
  const { selectedCompany } = useCompany();
  const root = `/${selectedCompany?.issuePrefix ?? "PAP"}`;
  const companyRecentTasks = recentTasks.filter(task => task.companyId === selectedCompany?.id);
  const handleRecentScroll = useScrollbarWhileScrolling();
  return (
    <FlyoutAppearanceProvider><TruncatedTextMarqueeProvider>
      <div className="design-sidebar">
        <div className="design-sidebar-brand">
          <SidebarCompanyMenu />
          <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" className="design-sidebar-search" aria-label={translateInstant("sidebar.globalSearch", { defaultValue: "Global search" })} onClick={() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true, cancelable: true }))}><Search aria-hidden /></Button></TooltipTrigger><TooltipContent side="right">{translateInstant("sidebar.searchTooltip", { defaultValue: "Search tasks, agents, projects" })}</TooltipContent></Tooltip>
        </div>
        <nav className="design-sidebar-navigation" aria-label="Main navigation">
          <div className="design-sidebar-primary">
            <Button variant="ghost" className="design-sidebar-new-task" onClick={onNewTask}><CirclePlus aria-hidden />{translateInstant("sidebar.newTask", { defaultValue: "New Task" })}</Button>
            <SidebarNavItem className="design-sidebar-item" to={`${root}/dashboard`} label={translateInstant("Dashboard", { defaultValue: "Dashboard" })} icon={LayoutDashboard} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/chats`} label={translateInstant("Chat", { defaultValue: "Chat" })} icon={MessageCircle} />
          </div>
          <SidebarSection label={translateInstant("Work", { defaultValue: "Work" })}>
            <SidebarNavItem className="design-sidebar-item" to={`${root}/issues`} label={translateInstant("Tasks", { defaultValue: "Tasks" })} icon={CircleCheck} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/projects`} label={translateInstant("Projects", { defaultValue: "Projects" })} icon={FolderOpen} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/routines`} label={translateInstant("Routines", { defaultValue: "Routines" })} icon={Repeat} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/artifacts`} label={translateInstant("Artifacts", { defaultValue: "Artifacts" })} icon={Package} />
          </SidebarSection>
          <SidebarSection label={translateInstant("Org", { defaultValue: "Org" })}>
            <SidebarNavItem className="design-sidebar-item" to={`${root}/agents`} label={translateInstant("Agents", { defaultValue: "Agents" })} icon={Users} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/skills`} label={translateInstant("Skills", { defaultValue: "Skills" })} icon={Boxes} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/apps`} label={translateInstant("Plugins", { defaultValue: "Plugins" })} icon={Unplug} />
            <SidebarNavItem className="design-sidebar-item" to={`${root}/activity`} label={translateInstant("auditFeed.title", { defaultValue: "Audit" })} icon={History} />
          </SidebarSection>
          {companyRecentTasks.length > 0 ? <div className="design-sidebar-recents">
            <SidebarSection label={translateInstant("dashboard.recentTasks", { defaultValue: "Recent Tasks" })}>
              <div onScroll={handleRecentScroll} className="design-sidebar-recent-list scrollbar-while-scrolling" role="region" aria-label={translateInstant("Recent tasks", { defaultValue: "Recent tasks" })} tabIndex={0}>
              {companyRecentTasks.map(issue => <RecentTaskNavItem key={issue.id} task={issue} className="design-sidebar-item" to={`${root}/issues/${recentTaskPathRef(issue)}`} label={issue.title} />)}
              </div>
            </SidebarSection>
          </div> : null}
        </nav>
        <SidebarConnectApps paused={!open} />
        <div className="design-sidebar-account"><SidebarAccountMenu /></div>
      </div>
    </TruncatedTextMarqueeProvider></FlyoutAppearanceProvider>
  );
}
