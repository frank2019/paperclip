import { translateInstant, getLocaleRevision } from "@/i18n";
import { uiStyle } from "@/lib/ui-refresh";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Shield, ShieldCheck } from "lucide-react";
import { accessApi } from "@/api/access";
import { QueryErrorState, useQueryView } from "@/components/QueryView";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { Card } from "@/components/ui/card";
import { companyDirectoryQueryOptions, useAccountIdentity } from "@/api/companies-query";
import { useToast } from "@/context/ToastContext";
import { queryKeys } from "@/lib/queryKeys";

function displayAccessUserName(
  name: string | null | undefined,
  email: string | null | undefined,
  id: string | null | undefined,
): string {
  if (!name) return email || id || "";
  return name === "Local user"
    ? translateInstant("Local user", { defaultValue: "Local user" })
    : name;
}

export function InstanceAccess() {
  const { userId: accountUserId, settled: accountSettled } = useAccountIdentity();
  const { setBreadcrumbs } = useBreadcrumbs();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const locale = getLocaleRevision();
  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setBreadcrumbs([
      { label: translateInstant("Settings", { defaultValue: "Settings" }), href: "/company/settings" },
      { label: translateInstant("Instance settings", { defaultValue: "Instance settings" }), href: "/company/settings/instance/general" },
      { label: translateInstant("Access", { defaultValue: "Access" }) },
    ]);
  }, [locale, setBreadcrumbs]);

  const usersQuery = useQuery({
    queryKey: queryKeys.access.adminUsers(search),
    queryFn: () => accessApi.searchAdminUsers(search),
  });
  const usersView = useQueryView(usersQuery);

  const companiesQuery = useQuery({
    ...companyDirectoryQueryOptions(accountUserId),
    enabled: accountSettled && usersQuery.isSuccess,
  });
  const companiesView = useQueryView(companiesQuery);
  const companies = companiesQuery.data ?? [];

  const selectedUser = useMemo(
    () => usersQuery.data?.find((user) => user.id === selectedUserId) ?? null,
    [selectedUserId, usersQuery.data],
  );

  const userAccessQuery = useQuery({
    queryKey: queryKeys.access.userCompanyAccess(selectedUserId ?? ""),
    queryFn: () => accessApi.getUserCompanyAccess(selectedUserId!),
    enabled: !!selectedUserId,
  });
  const userAccessView = useQueryView(userAccessQuery);

  useEffect(() => {
    if (!selectedUserId && usersQuery.data?.[0]) {
      setSelectedUserId(usersQuery.data[0].id);
    }
  }, [selectedUserId, usersQuery.data]);

  useEffect(() => {
    if (!userAccessQuery.data) return;
    setSelectedCompanyIds(
      new Set(
        userAccessQuery.data.companyAccess
          .filter((membership) => membership.status === "active")
          .map((membership) => membership.companyId),
      ),
    );
  }, [userAccessQuery.data]);

  const updateCompanyAccessMutation = useMutation({
    mutationFn: () => accessApi.setUserCompanyAccess(selectedUserId!, [...selectedCompanyIds]),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.access.userCompanyAccess(selectedUserId!) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.access.adminUsers(search) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
      pushToast({ title: translateInstant("Organization access updated", { defaultValue: "Organization access updated" }), tone: "success" });
    },
  });

  const setAdminMutation = useMutation({
    mutationFn: async (makeAdmin: boolean) => {
      if (!selectedUserId) throw new Error("No user selected");
      if (makeAdmin) return accessApi.promoteInstanceAdmin(selectedUserId);
      return accessApi.demoteInstanceAdmin(selectedUserId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.access.adminUsers(search) });
      if (selectedUserId) {
        await queryClient.invalidateQueries({ queryKey: queryKeys.access.userCompanyAccess(selectedUserId) });
      }
      pushToast({ title: translateInstant("Instance role updated", { defaultValue: "Instance role updated" }), tone: "success" });
    },
  });

  if (
    usersQuery.isLoading ||
    usersView.kind === "reconnecting" ||
    !accountSettled ||
    (usersQuery.isSuccess && (companiesQuery.isPending || companiesView.kind === "reconnecting"))
  ) {
    return <div className="text-sm text-muted-foreground">{translateInstant("Loading instance access…", { defaultValue: "Loading instance access…" })}</div>;
  }

  if (usersView.kind === "error") {
    if (usersView.errorKind === "forbidden") {
      return <div className="text-sm text-destructive">{translateInstant("Instance admin access is required to manage users.", { defaultValue: "Instance admin access is required to manage users." })}</div>;
    }
    return (
      <QueryErrorState
        size="page"
        error={usersQuery.error}
        action="actions.loadUsers"
        onRetry={usersView.retry}
        retrying={usersView.isFetching}
      />
    );
  }

  if (companiesView.kind === "error") {
    return (
      <QueryErrorState
        size="page"
        error={companiesQuery.error}
        action="actions.loadOrganizations"
        onRetry={companiesView.retry}
        retrying={companiesView.isFetching}
      />
    );
  }

  return (
    <div className="max-w-6xl space-y-6">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-muted-foreground" />
          <h1 className="text-lg font-semibold">{translateInstant("Instance Access", { defaultValue: "Instance Access" })}</h1>
        </div>
        <p className="max-w-3xl text-sm text-muted-foreground">
          {translateInstant("Search users, manage instance-admin status, and control which organizations they can access.", { defaultValue: "Search users, manage instance-admin status, and control which organizations they can access." })}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-(--gtc-34)">
        <Card className="block space-y-4 p-4">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">{translateInstant("Search users", { defaultValue: "Search users" })}</span>
            <input
              className={`w-full rounded-md border ${uiStyle("border-border", "field-outline")} bg-background px-3 py-2`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={translateInstant("Search by name or email", { defaultValue: "Search by name or email" })}
            />
          </label>
          <div className="space-y-2">
            {(usersQuery.data ?? []).map((user) => (
              <button
                key={user.id}
                type="button"
                onClick={() => setSelectedUserId(user.id)}
                className={`w-full rounded-lg border px-3 py-3 text-left transition-colors ${
                  user.id === selectedUserId
                    ? "border-foreground bg-accent"
                    : "border-border hover:bg-accent/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {displayAccessUserName(user.name, user.email, user.id)}
                    </div>
                    <div className="truncate text-sm text-muted-foreground">{user.email || user.id}</div>
                  </div>
                  {user.isInstanceAdmin ? (
                    <ShieldCheck className={uiStyle("h-4 w-4 text-emerald-600", "h-4 w-4 text-success")} />
                  ) : null}
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {translateInstant(
                    user.activeCompanyMembershipCount === 1
                      ? "instanceAccess.activeMemberships_one"
                      : "instanceAccess.activeMemberships_other",
                    {
                      count: user.activeCompanyMembershipCount,
                      defaultValue:
                        user.activeCompanyMembershipCount === 1
                          ? `${user.activeCompanyMembershipCount} active organization membership`
                          : `${user.activeCompanyMembershipCount} active organization memberships`,
                    },
                  )}
                </div>
              </button>
            ))}
          </div>
        </Card>

        <Card className="block space-y-4 p-5">
          {!selectedUserId ? (
            <div className="text-sm text-muted-foreground">{translateInstant("Select a user to inspect instance access.", { defaultValue: "Select a user to inspect instance access." })}</div>
          ) : userAccessQuery.isLoading || userAccessView.kind === "reconnecting" ? (
            <div className="text-sm text-muted-foreground">{translateInstant("Loading user access…", { defaultValue: "Loading user access…" })}</div>
          ) : userAccessView.kind === "error" ? (
            <QueryErrorState
              error={userAccessQuery.error}
              action={translateInstant("instanceAccess.loadAction", {
                defaultValue: "load user access",
              })}
              onRetry={userAccessView.retry}
              retrying={userAccessView.isFetching}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-lg font-semibold">
                    {displayAccessUserName(
                      selectedUser?.name,
                      selectedUser?.email,
                      selectedUserId,
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {selectedUser?.email || selectedUserId}
                  </div>
                </div>
                <Button
                  variant={selectedUser?.isInstanceAdmin ? "outline" : "default"}
                  onClick={() => setAdminMutation.mutate(!(selectedUser?.isInstanceAdmin ?? false))}
                  disabled={setAdminMutation.isPending}
                >
                  {selectedUser?.isInstanceAdmin ? translateInstant("Remove instance admin", { defaultValue: "Remove instance admin" }) : translateInstant("Promote to instance admin", { defaultValue: "Promote to instance admin" })}
                </Button>
              </div>

              <div className="space-y-3">
                <div>
                  <h2 className="text-sm font-semibold">{translateInstant("Organization access", { defaultValue: "Organization access" })}</h2>
                  <p className="text-sm text-muted-foreground">
                    {translateInstant("Toggle organization membership for this user. New access defaults to an active operator membership.", { defaultValue: "Toggle organization membership for this user. New access defaults to an active operator membership." })}
                  </p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {companies.map((company) => (
                    <label
                      key={company.id}
                      className="flex items-start gap-3 rounded-lg border border-border px-3 py-3"
                    >
                      <Checkbox
                        checked={selectedCompanyIds.has(company.id)}
                        onCheckedChange={(checked) => {
                          setSelectedCompanyIds((current) => {
                            const next = new Set(current);
                            if (checked) next.add(company.id);
                            else next.delete(company.id);
                            return next;
                          });
                        }}
                      />
                      <span className="space-y-1">
                        <span className="block text-sm font-medium">{company.name}</span>
                        <span className="block text-xs text-muted-foreground">{company.issuePrefix}</span>
                      </span>
                    </label>
                  ))}
                </div>
                <div className="flex justify-end">
                  <Button
                    onClick={() => updateCompanyAccessMutation.mutate()}
                    disabled={updateCompanyAccessMutation.isPending}
                  >
                    {updateCompanyAccessMutation.isPending ? translateInstant("Saving…", { defaultValue: "Saving…" }) : translateInstant("instanceAccess.saveOrganizationAccess", { defaultValue: "Save organization access" })}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-sm font-semibold">{translateInstant("Current memberships", { defaultValue: "Current memberships" })}</h2>
                <div className="space-y-2">
                  {(userAccessQuery.data?.companyAccess ?? []).map((membership) => (
                    <div
                      key={membership.id}
                      className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
                    >
                      <div>
                        <div className="font-medium">{membership.companyName || membership.companyId}</div>
                        <div className="text-muted-foreground">
                          {membership.membershipRole
                            ? translateInstant(`humanRole.${membership.membershipRole}`, {
                                defaultValue: membership.membershipRole,
                              })
                            : translateInstant("unset", { defaultValue: "unset" })}{" "}
                          •{" "}
                          {translateInstant(`status.${membership.status}`, {
                            defaultValue: membership.status,
                          })}
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(membership.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
