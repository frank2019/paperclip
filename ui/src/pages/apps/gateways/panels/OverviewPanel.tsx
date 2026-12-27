import { translateInstant } from "@/i18n";
import { uiStyle } from "@/lib/ui-refresh";
import { Copy } from "lucide-react";
import type { ToolMcpGatewayWithTokens, ToolProfileWithDetails } from "@paperclipai/shared";
import { Link } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { useToast } from "@/context/ToastContext";
import { cn } from "@/lib/utils";
import { copyTextToClipboard } from "@/lib/clipboard";
import {
  activeTokenCount,
  allowedToolsLabel,
  expiringTokenCount,
  formatScope,
  type GatewayAppRow,
  gatewayAppDisplayName,
  isGatewayOn,
} from "../gateway-helpers";

export function OverviewPanel({
  gateway,
  profile,
  apps,
  agentNames,
  projectNames,
  toggleDisabled,
  onToggle,
}: {
  gateway: ToolMcpGatewayWithTokens;
  profile: ToolProfileWithDetails | undefined;
  apps: GatewayAppRow[];
  agentNames: Map<string, string>;
  projectNames: Map<string, string>;
  toggleDisabled: boolean;
  onToggle: () => void;
}) {
  const { pushToast } = useToast();
  const endpoint = `${typeof window !== "undefined" ? window.location.origin : ""}${gateway.endpointPath}`;
  const active = activeTokenCount(gateway);
  const expiring = expiringTokenCount(gateway);
  const needsAttention = apps.filter((app) => app.needsAttention);
  const on = isGatewayOn(gateway);

  const snippet = [
    "{",
    '  "mcpServers": {',
    `    "paperclip-${gateway.displaySlug}": {`,
    `      "url": "${endpoint}",`,
    '      "headers": { "Authorization": "Bearer pcgw_•••_TOKEN" }',
    "    }",
    "  }",
    "}",
  ].join("\n");

  async function copy(value: string, label: string) {
    try {
      await copyTextToClipboard(value);
      pushToast({ title: translateInstant("Copied", { defaultValue: "Copied" }), body: label, tone: "success" });
    } catch {
      pushToast({ title: translateInstant("Copy failed", { defaultValue: "Copy failed" }), body: translateInstant("agentAction.clipboardUnavailable", { defaultValue: "Clipboard access is unavailable." }), tone: "error" });
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border p-4">
          <div className="text-xs font-medium text-muted-foreground">{on ? translateInstant("On", { defaultValue: "On" }) : translateInstant("Off", { defaultValue: "Off" })}</div>
          <div className="mt-2">
            <ToggleSwitch checked={on} disabled={toggleDisabled} onCheckedChange={onToggle} aria-label={translateInstant("apps.gateways.overview.toggleAriaLabel", { defaultValue: "Toggle gateway" })} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{translateInstant("apps.gateways.overview.toggleHelp", { defaultValue: "Toggle the whole gateway off here." })}</p>
        </div>
        <StatCard label={translateInstant("apps.common.apps", { defaultValue: "Apps" })}>
          {apps.length} {apps.length === 1 ? translateInstant("apps.gateways.activity.fallbackApp", { defaultValue: "app" }) : "apps"}
          {profile ? ` · ${allowedToolsLabel(profile)}` : ""}
        </StatCard>
        <StatCard label={translateInstant("Tokens", { defaultValue: "Tokens" })}>
          {active} active{expiring > 0 ? ` · ${expiring} expiring` : ""}
        </StatCard>
        <StatCard label={translateInstant("apps.gateways.overview.healthStat", { defaultValue: "Health" })}>
          {needsAttention.length === 0 ? translateInstant("apps.gateways.overview.healthGood", { defaultValue: "All green" }) : `${needsAttention.length} needs attention`}
        </StatCard>
      </div>

      <section className="rounded-lg border border-border p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">{translateInstant("apps.detail.permissions.access.title", { defaultValue: "Who can use it" })}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {translateInstant("apps.gateways.overview.whoCanUseItBody", { defaultValue: "Anyone holding an active token below, restricted by the rules in the bound profile." })}
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip>Scope · {formatScope(gateway, projectNames, agentNames)}</Chip>
          <Chip>Profile · {profile?.name ?? translateInstant("apps.gateways.overview.unavailable", { defaultValue: "Unavailable" })}</Chip>
          <Chip>{active} active {active === 1 ? "token" : translateInstant("issuesList.tokens", { defaultValue: "tokens" })}</Chip>
        </div>
      </section>

      <section className="rounded-lg border border-border p-4">
        <h3 className="text-sm font-semibold text-foreground">{translateInstant("apps.gateways.overview.appsInGatewayTitle", { defaultValue: "Apps in this gateway" })}</h3>
        {apps.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {translateInstant("apps.gateways.overview.appsEmpty", { defaultValue: "This gateway’s profile doesn’t include any apps yet." })}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {apps.map((app) => (
              <AppRow key={app.application.id} app={app} />
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-border bg-muted/30 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">{translateInstant("apps.gateways.overview.clientConnectTitle", { defaultValue: "How clients connect" })}</h3>
          <Button variant="outline" size="sm" onClick={() => void copy(snippet, "Client config")}>
            <Copy className="mr-1 h-3.5 w-3.5" />
            {translateInstant("Copy", { defaultValue: "Copy" })}
          </Button>
        </div>
        <pre className="mt-3 overflow-auto whitespace-pre-wrap break-words rounded bg-background p-3 font-mono text-xs text-muted-foreground">
          {snippet}
        </pre>
      </section>
    </div>
  );
}

function StatCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border p-4">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-2 text-sm font-semibold text-foreground">{children}</div>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-border px-3 py-1 text-xs font-medium text-foreground">
      {children}
    </span>
  );
}

function AppRow({ app }: { app: GatewayAppRow }) {
  const href = app.connection
    ? `/apps/${app.connection.id}/permissions`
    : `/apps/app/${app.application.id}/permissions`;
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <Link to={href} className="font-medium text-foreground hover:underline">
          {gatewayAppDisplayName(app)}
        </Link>
        <div className="text-xs text-muted-foreground">
          {app.toolCount} {app.toolCount === 1 ? translateInstant("apps.gateways.activity.fallbackTool", { defaultValue: "tool" }) : "tools"}
          {app.needsAttention && app.attentionReason ? ` · ${app.attentionReason}` : ""}
        </div>
      </div>
      <span
        className={cn(
          "shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium",
          app.needsAttention
            ? "border-foreground bg-foreground text-background"
            : uiStyle("border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", "border-success/30 bg-success-surface text-success"),
        )}
      >
        {app.needsAttention ? translateInstant("Needs attention", { defaultValue: "Needs attention" }) : translateInstant("Healthy", { defaultValue: "Healthy" })}
      </span>
    </li>
  );
}
