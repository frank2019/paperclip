import { translateInstant, getLocaleRevision } from "@/i18n";
import { uiStyle } from "@/lib/ui-refresh";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  HUMAN_COMPANY_MEMBERSHIP_ROLE_LABELS,
  hidesCompanyPage,
  type Agent,
} from "@paperclipai/shared";
import { Shield, ShieldCheck, Trash2 } from "lucide-react";
import { accessApi, type CompanyMember } from "@/api/access";
import { issuesApi } from "@/api/issues";
import { companyAgentsQuery } from "@/lib/company-agents-query";
import { localizeLocalBoardName } from "@/lib/company-members";
import { QueryErrorState, isQueryViewSettled, useQueryView } from "@/components/QueryView";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { useToast } from "@/context/ToastContext";
import { Link, Navigate, useSearchParams } from "@/lib/router";
import { queryKeys } from "@/lib/queryKeys";
import { ANALYTICS_WORK_CONTENT_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";
import { PluginSlotMount, usePluginSlots } from "@/plugins/slots";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { PageTabBar } from "@/components/PageTabBar";
import { useHiddenSettings } from "@/hooks/useHiddenSettings";
import { usePageContentReady } from "@/hooks/usePageContentReady";
import { InvitesSection } from "@/components/access/InvitesSection";
import { describeError } from "@/api/errors";

const reassignmentIssueStatuses = "backlog,todo,in_progress,in_review,blocked,failed,timed_out";
type EditableMemberStatus = "pending" | "active" | "suspended";

export function CompanyAccess() {
  const { selectedCompany, selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const membersHeaderSlotsResult = usePluginSlots({
    slotTypes: ["companyMembersHeaderAction"],
    companyId: selectedCompanyId,
    enabled: Boolean(selectedCompanyId),
  });
  const membersHeaderActionSlots = membersHeaderSlotsResult?.slots ?? [];
  const membersHeaderActionError = membersHeaderSlotsResult?.errorMessage ?? null;
  const hasPluginMembersHeaderAction =
    !membersHeaderActionError && membersHeaderActionSlots.length > 0;
  // Invites render as a tab of this page; `company.invites` hides just that
  // tab while `company.members` (the route gate) hides the whole page.
  const { hidden: hiddenSettings } = useHiddenSettings();
  const hideInvitesTab = hidesCompanyPage(hiddenSettings, "company.invites");
  const requestedTab = searchParams.get("tab") === "invites" ? "invites" : "members";
  const activeTab = hideInvitesTab ? "members" : requestedTab;
  const handleTabChange = (value: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === "invites") {
          next.set("tab", "invites");
        } else {
          next.delete("tab");
        }
        return next;
      },
      { replace: true },
    );
  };
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [reassignmentTarget, setReassignmentTarget] = useState<string>("__unassigned");
  const [draftRole, setDraftRole] = useState<CompanyMember["membershipRole"]>(null);
  const [draftStatus, setDraftStatus] = useState<EditableMemberStatus>("active");

  useEffect(() => {
    setBreadcrumbs([
      { label: selectedCompany?.name ?? translateInstant("Organization", { defaultValue: "Organization" }), href: "/dashboard" },
      { label: translateInstant("Settings", { defaultValue: "Settings" }), href: "/company/settings" },
      { label: translateInstant("Members", { defaultValue: "Members" }) },
    ]);
  }, [selectedCompany?.name, setBreadcrumbs, getLocaleRevision()]);

  const membersQuery = useQuery({
    queryKey: queryKeys.access.companyMembers(selectedCompanyId ?? ""),
    queryFn: () => accessApi.listMembers(selectedCompanyId!),
    enabled: !!selectedCompanyId,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const membersView = useQueryView(membersQuery);
  const invitesTabMounted =
    activeTab === "invites" &&
    isQueryViewSettled(membersView.kind) &&
    membersView.kind !== "error";
  usePageContentReady(!selectedCompanyId || isQueryViewSettled(membersView.kind), null, {
    enabled: Boolean(selectedCompanyId) && !invitesTabMounted,
  });

  const agentsQuery = useQuery({
    ...companyAgentsQuery(selectedCompanyId ?? ""),
    enabled: !!selectedCompanyId,
  });

  const joinRequestsQuery = useQuery({
    queryKey: queryKeys.access.joinRequests(selectedCompanyId ?? "", "pending_approval"),
    queryFn: () => accessApi.listJoinRequests(selectedCompanyId!, "pending_approval"),
    enabled: !!selectedCompanyId && !!membersQuery.data?.access.canApproveJoinRequests,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const refreshAccessData = async () => {
    if (!selectedCompanyId) return;
    await queryClient.invalidateQueries({ queryKey: queryKeys.access.companyMembers(selectedCompanyId) });
    await queryClient.invalidateQueries({ queryKey: queryKeys.access.companyUserDirectory(selectedCompanyId) });
    await queryClient.invalidateQueries({ queryKey: queryKeys.access.joinRequests(selectedCompanyId, "pending_approval") });
  };

  const updateMemberMutation = useMutation({
    mutationFn: async (input: { memberId: string; membershipRole: CompanyMember["membershipRole"]; status: EditableMemberStatus }) => {
      return accessApi.updateMember(selectedCompanyId!, input.memberId, {
        membershipRole: input.membershipRole,
        status: input.status,
      });
    },
    onSuccess: async () => {
      setEditingMemberId(null);
      await refreshAccessData();
      pushToast({
        title: translateInstant("Member updated", { defaultValue: "Member updated" }),
        tone: "success",
      });
    },
    onError: (error) => {
      pushToast({
        title: translateInstant("Failed to update member", { defaultValue: "Failed to update member" }),
        body: describeError(error).body,
        tone: "error",
      });
    },
  });

  const approveJoinRequestMutation = useMutation({
    mutationFn: (requestId: string) => accessApi.approveJoinRequest(selectedCompanyId!, requestId),
    onSuccess: async () => {
      await refreshAccessData();
      pushToast({
        title: translateInstant("Join request approved", { defaultValue: "Join request approved" }),
        tone: "success",
      });
    },
    onError: (error) => {
      pushToast({
        title: translateInstant("Failed to approve join request", { defaultValue: "Failed to approve join request" }),
        body: describeError(error).body,
        tone: "error",
      });
    },
  });

  const rejectJoinRequestMutation = useMutation({
    mutationFn: (requestId: string) => accessApi.rejectJoinRequest(selectedCompanyId!, requestId),
    onSuccess: async () => {
      await refreshAccessData();
      pushToast({
        title: translateInstant("Join request rejected", { defaultValue: "Join request rejected" }),
        tone: "success",
      });
    },
    onError: (error) => {
      pushToast({
        title: translateInstant("Failed to reject join request", { defaultValue: "Failed to reject join request" }),
        body: describeError(error).body,
        tone: "error",
      });
    },
  });

  const editingMember = useMemo(
    () => membersQuery.data?.members.find((member) => member.id === editingMemberId) ?? null,
    [editingMemberId, membersQuery.data?.members],
  );
  const removingMember = useMemo(
    () => membersQuery.data?.members.find((member) => member.id === removingMemberId) ?? null,
    [removingMemberId, membersQuery.data?.members],
  );

  const assignedIssuesQuery = useQuery({
    queryKey: ["access", "member-assigned-issues", selectedCompanyId ?? "", removingMember?.principalId ?? ""],
    queryFn: () =>
      issuesApi.list(selectedCompanyId!, {
        assigneeUserId: removingMember!.principalId,
        status: reassignmentIssueStatuses,
      }),
    enabled: !!selectedCompanyId && !!removingMember,
    refetchOnWindowFocus: false,
  });

  const archiveMemberMutation = useMutation({
    mutationFn: async (input: { memberId: string; target: string }) => {
      const reassignment =
        input.target.startsWith("agent:")
          ? { assigneeAgentId: input.target.slice("agent:".length), assigneeUserId: null }
          : input.target.startsWith("user:")
            ? { assigneeAgentId: null, assigneeUserId: input.target.slice("user:".length) }
            : null;
      return accessApi.archiveMember(selectedCompanyId!, input.memberId, { reassignment });
    },
    onSuccess: async (result) => {
      setRemovingMemberId(null);
      setReassignmentTarget("__unassigned");
      await refreshAccessData();
      if (selectedCompanyId) {
        await queryClient.invalidateQueries({ queryKey: queryKeys.issues.list(selectedCompanyId) });
        await queryClient.invalidateQueries({ queryKey: queryKeys.issues.listAssignedToMe(selectedCompanyId) });
        await queryClient.invalidateQueries({ queryKey: queryKeys.issues.listTouchedByMe(selectedCompanyId) });
      }
      pushToast({
        title: translateInstant("Member removed", { defaultValue: "Member removed" }),
        body:
          result.reassignedIssueCount > 0
            ? `${result.reassignedIssueCount} assigned task${result.reassignedIssueCount === 1 ? "" : "s"} cleaned up.`
            : undefined,
        tone: "success",
      });
    },
    onError: (error) => {
      pushToast({
        title: translateInstant("Failed to remove member", { defaultValue: "Failed to remove member" }),
        body: describeError(error).body,
        tone: "error",
      });
    },
  });

  useEffect(() => {
    if (!editingMember) return;
    setDraftRole(editingMember.membershipRole);
    setDraftStatus(isEditableMemberStatus(editingMember.status) ? editingMember.status : "suspended");
  }, [editingMember]);

  useEffect(() => {
    if (!removingMember) return;
    setReassignmentTarget("__unassigned");
  }, [removingMember]);

  if (!selectedCompanyId) {
    return <div className="text-sm text-muted-foreground">{translateInstant("Select an organization to manage access.", { defaultValue: "Select an organization to manage access." })}</div>;
  }

  if (membersQuery.isLoading || membersView.kind === "reconnecting") {
    return <div className="text-sm text-muted-foreground">{translateInstant("Loading organization access…", { defaultValue: "Loading organization access…" })}</div>;
  }

  if (membersView.kind === "error") {
    if (membersView.errorKind === "forbidden") {
      return <div className="text-sm text-destructive">{translateInstant("companyAccess.noPermissionManageMembers", { defaultValue: "You do not have permission to manage organization members." })}</div>;
    }
    return (
      <QueryErrorState
        size="page"
        error={membersQuery.error}
        action="load organization members"
        onRetry={membersView.retry}
        retrying={membersView.isFetching}
      />
    );
  }

  const members = membersQuery.data?.members ?? [];
  const access = membersQuery.data?.access;
  const pendingHumanJoinRequests =
    joinRequestsQuery.data?.filter((request) => request.requestType === "human") ?? [];
  const joinRequestActionPending =
    approveJoinRequestMutation.isPending || rejectJoinRequestMutation.isPending;
  const activeReassignmentUsers = members.filter(
    (member) =>
      member.status === "active" &&
      member.principalType === "user" &&
      member.id !== removingMemberId,
  );
  const activeReassignmentAgents = (agentsQuery.data ?? []).filter(isAssignableAgent);
  const assignedIssues = assignedIssuesQuery.data ?? [];

  return (
    <div className="min-w-0 max-w-6xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-muted-foreground" />
          <h1 className="text-lg font-semibold">{translateInstant("Organization Members", { defaultValue: "Organization Members" })}</h1>
        </div>
        {hasPluginMembersHeaderAction ? (
          <div className="flex flex-wrap items-center gap-2">
            {membersHeaderActionSlots.map((slot) => (
              <PluginSlotMount
                key={`${slot.pluginId}:${slot.pluginVersion}:${slot.id}`}
                slot={slot}
                context={{
                  companyId: selectedCompanyId,
                  companyPrefix: selectedCompany?.issuePrefix ?? null,
                }}
              />
            ))}
          </div>
        ) : null}
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="flex min-w-0 max-w-full flex-col gap-4">
        {!hideInvitesTab && (
          <PageTabBar
            items={[
              { value: "members", label: translateInstant("Members", { defaultValue: "Members" }) },
              { value: "invites", label: translateInstant("Invites", { defaultValue: "Invites" }) },
            ]}
            align="start"
            value={activeTab}
            onValueChange={handleTabChange}
          />
        )}
        <TabsContent value="members" className="min-w-0 max-w-full space-y-8">

      {access && !access.currentUserRole && (
        <div className={uiStyle("rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200", "rounded-xl bg-warning-surface px-4 py-3 text-sm text-warning")}>
          {translateInstant("This account can manage access here through instance-admin privileges, but it does not currently hold an active organization membership.", { defaultValue: "This account can manage access here through instance-admin privileges, but it does not currently hold an active organization membership." })}
        </div>
      )}

      <section className="min-w-0 max-w-full space-y-4">
        {access?.canApproveJoinRequests && pendingHumanJoinRequests.length > 0 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">{translateInstant("Pending human joins", { defaultValue: "Pending human joins" })}</h3>
                <p className="text-sm text-muted-foreground">
                  {translateInstant("Review pending join requests before they become active organization members.", { defaultValue: "Review pending join requests before they become active organization members." })}
                </p>
              </div>
              <Badge variant="outline">{pendingHumanJoinRequests.length} {translateInstant("pending", { defaultValue: "pending" })}</Badge>
            </div>
            <div className="space-y-3">
              {pendingHumanJoinRequests.map((request) => (
                <PendingJoinRequestCard
                  key={request.id}
                  title={
                    request.requesterUser?.name ||
                    request.requestEmailSnapshot ||
                    request.requestingUserId ||
                    translateInstant("Unknown human requester", { defaultValue: "Unknown human requester" })
                  }
                  subtitle={
                    request.requesterUser?.email ||
                    request.requestEmailSnapshot ||
                    request.requestingUserId ||
                    translateInstant("No email available", { defaultValue: "No email available" })
                  }
                  context={
                    request.invite
                      ? request.invite.humanRole
                        ? translateInstant("companyAccess.joinInviteContextDefaultRole", {
                            types: translateInstant(`companyAccess.joinType.${request.invite.allowedJoinTypes}`, {
                              defaultValue: request.invite.allowedJoinTypes,
                            }),
                            role: translateInstant(`humanRole.${request.invite.humanRole}`, {
                              defaultValue: request.invite.humanRole,
                            }),
                            defaultValue: `${request.invite.allowedJoinTypes} join invite • default role ${request.invite.humanRole}`,
                          })
                        : translateInstant("companyAccess.joinInviteContext", {
                            types: translateInstant(`companyAccess.joinType.${request.invite.allowedJoinTypes}`, {
                              defaultValue: request.invite.allowedJoinTypes,
                            }),
                            defaultValue: `${request.invite.allowedJoinTypes} join invite`,
                          })
                      : translateInstant("Invite metadata unavailable", { defaultValue: "Invite metadata unavailable" })
                  }
                  detail={translateInstant("Submitted {{date}}", { date: new Date(request.createdAt).toLocaleString(), defaultValue: `Submitted ${new Date(request.createdAt).toLocaleString()}` })}
                  approveLabel={translateInstant("Approve human", { defaultValue: "Approve human" })}
                  rejectLabel={translateInstant("Reject human", { defaultValue: "Reject human" })}
                  disabled={joinRequestActionPending}
                  onApprove={() => approveJoinRequestMutation.mutate(request.id)}
                  onReject={() => rejectJoinRequestMutation.mutate(request.id)}
                />
              ))}
            </div>
          </div>
        ) : null}

        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-(--sz-44rem) text-left text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="px-3 py-2 font-medium">{translateInstant("Name", { defaultValue: "Name" })}</th>
                <th className="px-3 py-2 font-medium">{translateInstant("Email", { defaultValue: "Email" })}</th>
                <th className="px-3 py-2 font-medium">{translateInstant("Role", { defaultValue: "Role" })}</th>
                <th className="px-3 py-2 font-medium">{translateInstant("Status", { defaultValue: "Status" })}</th>
                <th className="px-3 py-2 text-right font-medium">{translateInstant("Action", { defaultValue: "Action" })}</th>
              </tr>
            </thead>
            <tbody>
              {members.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-muted-foreground">
                    {translateInstant("No user memberships found for this organization yet.", { defaultValue: "No user memberships found for this organization yet." })}
                  </td>
                </tr>
              ) : members.map((member) => {
                const removalReason = member.removal?.reason
                  ? translateInstant(member.removal.reason, { defaultValue: member.removal.reason })
                  : null;
                const canArchive = member.removal?.canArchive ?? true;
                const displayName = memberDisplayName(member);
                return (
                  <tr key={member.id} className="border-b border-border last:border-b-0">
                    <td className="px-3 py-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar size="sm">
                          {member.user?.image ? <AvatarImage src={member.user.image} alt={displayName} /> : null}
                          <AvatarFallback>{memberInitials(member)}</AvatarFallback>
                        </Avatar>
                        <span className="truncate font-medium">{displayName}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {member.user?.email || member.principalId}
                    </td>
                    <td className="px-3 py-3">
                      {member.membershipRole
                        ? translateInstant(`humanRole.${member.membershipRole}`, {
                            defaultValue: HUMAN_COMPANY_MEMBERSHIP_ROLE_LABELS[member.membershipRole],
                          })
                        : translateInstant("Unset", { defaultValue: "Unset" })}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={member.status === "active" ? "secondary" : member.status === "suspended" ? "destructive" : "outline"}>
                        {translateInstant(`status.${member.status}`, {
                          defaultValue: member.status.replace("_", " "),
                        })}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => setEditingMemberId(member.id)}>
                          {translateInstant("Edit", { defaultValue: "Edit" })}
                        </Button>
                        <span
                          className="inline-flex"
                          title={!canArchive ? removalReason ?? undefined : undefined}
                        >
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setRemovingMemberId(member.id)}
                            disabled={!canArchive}
                            title={!canArchive ? removalReason ?? undefined : undefined}
                          >
                            <Trash2 className="mr-1 h-3.5 w-3.5" />
                            {translateInstant("Remove", { defaultValue: "Remove" })}
                          </Button>
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={!!editingMember} onOpenChange={(open) => !open && setEditingMemberId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{translateInstant("Edit member", { defaultValue: "Edit member" })}</DialogTitle>
            <DialogDescription>
              {translateInstant("companyAccess.updateMemberDescription", {
            name: memberDisplayName(editingMember),
            defaultValue: `Update organization role and membership status for ${memberDisplayName(editingMember)}.`,
          })}
            </DialogDescription>
          </DialogHeader>
          {editingMember && (
            <div className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-2 text-sm">
                  <span className="font-medium">{translateInstant("Organization role", { defaultValue: "Organization role" })}</span>
                  <select
                    className={`w-full rounded-md border ${uiStyle("border-border", "field-outline")} bg-background px-3 py-2`}
                    value={draftRole ?? ""}
                    onChange={(event) =>
                      setDraftRole((event.target.value || null) as CompanyMember["membershipRole"])
                    }
                  >
                    <option value="">{translateInstant("Unset", { defaultValue: "Unset" })}</option>
                    {Object.entries(HUMAN_COMPANY_MEMBERSHIP_ROLE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {translateInstant(`humanRole.${value}`, { defaultValue: label })}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-2 text-sm">
                  <span className="font-medium">{translateInstant("Membership status", { defaultValue: "Membership status" })}</span>
                  <select
                    className={`w-full rounded-md border ${uiStyle("border-border", "field-outline")} bg-background px-3 py-2`}
                    value={draftStatus}
                    onChange={(event) =>
                      setDraftStatus(event.target.value as EditableMemberStatus)
                    }
                  >
                    <option value="active">{translateInstant("Active", { defaultValue: "Active" })}</option>
                    <option value="pending">{translateInstant("Pending", { defaultValue: "Pending" })}</option>
                    <option value="suspended">{translateInstant("Suspended", { defaultValue: "Suspended" })}</option>
                  </select>
                </label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingMemberId(null)}>
              {translateInstant("Cancel", { defaultValue: "Cancel" })}
            </Button>
            <Button
              onClick={() => {
                if (!editingMember) return;
                updateMemberMutation.mutate({
                  memberId: editingMember.id,
                  membershipRole: draftRole,
                  status: draftStatus,
                });
              }}
              disabled={updateMemberMutation.isPending}
            >
              {updateMemberMutation.isPending ? translateInstant("Saving…", { defaultValue: "Saving…" }) : translateInstant("Save member", { defaultValue: "Save member" })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!removingMember} onOpenChange={(open) => !open && setRemovingMemberId(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{translateInstant("Remove member", { defaultValue: "Remove member" })}</DialogTitle>
            <DialogDescription>
              {translateInstant("companyAccess.removeMemberDescription", {
            name: memberDisplayName(removingMember),
            defaultValue: `Archive ${memberDisplayName(removingMember)} and move active assignments before hiding this user from assignment fields.`,
          })}
            </DialogDescription>
          </DialogHeader>
          {removingMember && (
            <div className="space-y-5">
              <div className="rounded-lg border border-border px-3 py-3">
                <div className="text-sm font-medium">{memberDisplayName(removingMember)}</div>
                <div className="text-sm text-muted-foreground">{removingMember.user?.email || removingMember.principalId}</div>
                <div className="mt-2 text-sm text-muted-foreground">
                  {assignedIssuesQuery.isLoading
                    ? translateInstant("companyAccess.checkingAssignedTasks", { defaultValue: "Checking assigned tasks..." })
                    : translateInstant(assignedIssues.length === 1 ? "companyAccess.openAssignedTasksCount_one" : "companyAccess.openAssignedTasksCount", { count: assignedIssues.length, defaultValue: `${assignedIssues.length} open assigned task${assignedIssues.length === 1 ? "" : "s"}` })}
                </div>
              </div>

              {assignedIssues.length > 0 ? (
                <div className="space-y-2">
                  <div className="text-sm font-medium">{translateInstant("Task reassignment", { defaultValue: "Task reassignment" })}</div>
                  <select
                    className={`w-full rounded-md border ${uiStyle("border-border", "field-outline")} bg-background px-3 py-2 text-sm`}
                    value={reassignmentTarget}
                    onChange={(event) => setReassignmentTarget(event.target.value)}
                  >
                    <option value="__unassigned">{translateInstant("Leave unassigned", { defaultValue: "Leave unassigned" })}</option>
                    {activeReassignmentUsers.length > 0 ? (
                      <optgroup label={translateInstant("Humans", { defaultValue: "Humans" })}>
                        {activeReassignmentUsers.map((member) => (
                          <option key={member.id} value={`user:${member.principalId}`}>
                            {memberDisplayName(member)}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                    {activeReassignmentAgents.length > 0 ? (
                      <optgroup label={translateInstant("Agents", { defaultValue: "Agents" })}>
                        {activeReassignmentAgents.map((agent) => (
                          <option key={agent.id} value={`agent:${agent.id}`}>
                            {agent.name} ({agent.role})
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                  </select>
                  <div className="max-h-36 overflow-auto rounded-lg border border-border">
                    {assignedIssues.slice(0, 6).map((issue) => (
                      <div key={issue.id} className="border-b border-border px-3 py-2 text-sm last:border-b-0">
                        <div className="font-medium">{issue.identifier ?? issue.id.slice(0, 8)}</div>
                        <div className={cn("truncate text-muted-foreground", ANALYTICS_WORK_CONTENT_CLASS)}>{issue.title}</div>
                      </div>
                    ))}
                    {assignedIssues.length > 6 ? (
                      <div className="px-3 py-2 text-sm text-muted-foreground">
                        {assignedIssues.length - 6 === 1 ? translateInstant("companyAccess.moreTasksOne", { count: assignedIssues.length - 6, defaultValue: "{{count}} more task" }) : translateInstant("companyAccess.moreTasksOther", { count: assignedIssues.length - 6, defaultValue: "{{count}} more tasks" })}
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemovingMemberId(null)}>
              {translateInstant("Cancel", { defaultValue: "Cancel" })}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!removingMember) return;
                archiveMemberMutation.mutate({
                  memberId: removingMember.id,
                  target: reassignmentTarget,
                });
              }}
              disabled={archiveMemberMutation.isPending || assignedIssuesQuery.isLoading}
            >
              {archiveMemberMutation.isPending ? translateInstant("Removing...", { defaultValue: "Removing..." }) : translateInstant("Remove member", { defaultValue: "Remove member" })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        </TabsContent>
        {!hideInvitesTab && (
          <TabsContent value="invites" className="min-w-0 max-w-full">
            <InvitesSection />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

export function CompanyAccessLegacyRoute() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const { slots, isLoading, errorMessage } = usePluginSlots({
    slotTypes: ["companySettingsPage"],
    companyId: selectedCompanyId,
    enabled: !!selectedCompanyId,
  });

  useEffect(() => {
    setBreadcrumbs([
      { label: translateInstant("Settings", { defaultValue: "Settings" }), href: "/company/settings" },
      { label: translateInstant("Access", { defaultValue: "Access" }) },
    ]);
  }, [setBreadcrumbs, getLocaleRevision()]);

  const permissionsSlot = slots.find((slot) => slot.routePath === "permissions");
  usePageContentReady(!selectedCompanyId || !isLoading, null, {
    enabled: Boolean(selectedCompanyId) && !permissionsSlot,
  });
  if (permissionsSlot) {
    return <Navigate to="/company/settings/permissions" replace />;
  }

  if (isLoading) {
    return <div className="text-sm text-muted-foreground">{translateInstant("Checking for advanced permission extensions...", { defaultValue: "Checking for advanced permission extensions..." })}</div>;
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-muted-foreground" />
          <h1 className="text-lg font-semibold">{translateInstant("Advanced Permissions", { defaultValue: "Advanced Permissions" })}</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          {translateInstant("Advanced access, scoped assignment, and explicit grant controls are provided by installed organization settings extensions.", { defaultValue: "Advanced access, scoped assignment, and explicit grant controls are provided by installed organization settings extensions." })}
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-border px-5 py-5">
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">{translateInstant("Advanced permissions unavailable", { defaultValue: "Advanced permissions unavailable" })}</h2>
          <p className="text-sm text-muted-foreground">
            {translateInstant("Core Paperclip keeps enforcing organization boundaries and any existing restrictive policy data, but editing advanced permissions requires an installed extension.", { defaultValue: "Core Paperclip keeps enforcing organization boundaries and any existing restrictive policy data, but editing advanced permissions requires an installed extension." })}
          </p>
          {errorMessage ? (
            <p className="text-sm text-destructive">{translateInstant("Plugin extensions unavailable:", { defaultValue: "Plugin extensions unavailable:" })} {errorMessage}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/company/settings/members">{translateInstant("Open Members", { defaultValue: "Open Members" })}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/company/settings/members?tab=invites">{translateInstant("Open Invites", { defaultValue: "Open Invites" })}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function memberDisplayName(member: CompanyMember | null) {
  if (!member) return translateInstant("this member", { defaultValue: "this member" });
  const name = localizeLocalBoardName(member.user?.name?.trim(), member.principalId);
  return name || member.user?.email || member.principalId;
}

function memberInitials(member: CompanyMember) {
  const value = memberDisplayName(member).trim();
  const parts = value.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return `${parts[0]?.[0] ?? ""}${parts.at(-1)?.[0] ?? ""}`.toUpperCase();
  }
  return value.slice(0, 2).toUpperCase();
}

function isAssignableAgent(agent: Agent) {
  return agent.status !== "terminated" && agent.status !== "pending_approval";
}

function isEditableMemberStatus(status: CompanyMember["status"]): status is EditableMemberStatus {
  return status === "pending" || status === "active" || status === "suspended";
}

function PendingJoinRequestCard({
  title,
  subtitle,
  context,
  detail,
  detailSecondary,
  approveLabel,
  rejectLabel,
  disabled,
  onApprove,
  onReject,
}: {
  title: string;
  subtitle: string;
  context: string;
  detail: string;
  detailSecondary?: string;
  approveLabel: string;
  rejectLabel: string;
  disabled: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <div className="py-3">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div>
            <div className="font-medium">{title}</div>
            <div className="text-sm text-muted-foreground">{subtitle}</div>
          </div>
          <div className="text-sm text-muted-foreground">{context}</div>
          <div className="text-sm text-muted-foreground">{detail}</div>
          {detailSecondary ? <div className="text-sm text-muted-foreground">{detailSecondary}</div> : null}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onReject} disabled={disabled}>
            {rejectLabel}
          </Button>
          <Button type="button" onClick={onApprove} disabled={disabled}>
            {approveLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
