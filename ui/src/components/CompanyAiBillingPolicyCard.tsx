import { translateInstant } from "@/i18n";
import { useState } from "react";
import type { AiBillingPolicy } from "@paperclipai/shared";
import { KeyRound, Lock, ShieldAlert, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "../lib/utils";

export interface CompanyAiBillingPolicyCardProps {
  companyName: string;
  policy: AiBillingPolicy;
  onChangePolicy?: (policy: AiBillingPolicy) => void;
  isSaving?: boolean;
  error?: string | null;
  subscriptionSummary?: string;
}

export function CompanyAiBillingPolicyCard({
  companyName,
  policy,
  onChangePolicy,
  isSaving = false,
  error = null,
  subscriptionSummary,
}: CompanyAiBillingPolicyCardProps) {
  const [confirmRelax, setConfirmRelax] = useState(false);
  const isLocked = policy === "subscription_only";
  const displayedSubscriptionSummary =
    subscriptionSummary ??
    translateInstant("companyAiBilling.defaultSubscriptionSummary", {
      defaultValue: "Connected ChatGPT / Claude / Gemini subscriptions",
    });

  return (
    <Card className="overflow-hidden border-border">
      <CardHeader className="px-5 pt-5 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-muted-foreground">
                {translateInstant("companyAiBilling.title", { defaultValue: "AI billing policy" })}
              </span>
              <Badge
                variant="outline"
                className={cn(
                  isLocked
                    ? "border-(--status-task-done)/40 bg-(--status-task-done)/10 text-(--status-task-done)"
                    : "border-(--status-task-todo)/40 bg-(--status-task-todo)/10 text-(--status-task-todo)",
                )}
              >
                {isLocked
                  ? translateInstant("companyAiBilling.badgeLocked", {
                      defaultValue: "Subscription-only · No paid fallback",
                    })
                  : translateInstant("companyAiBilling.badgePaid", {
                      defaultValue: "Paid API keys & credits allowed",
                    })}
              </Badge>
            </div>
            <CardTitle className="mt-1 text-base">{companyName}</CardTitle>
            <CardDescription className="mt-1">
              {translateInstant("companyAiBilling.description", {
                defaultValue:
                  "Controls which AI authentication and billing methods agents are allowed to bind or execute against. Enforced fail-closed at binding time and run admission.",
              })}
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 px-5 pb-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={isSaving || !onChangePolicy}
            onClick={() => {
              setConfirmRelax(false);
              if (!isLocked) onChangePolicy?.("subscription_only");
            }}
            className={cn(
              "rounded-xl border p-4 text-left transition-colors disabled:opacity-60",
              isLocked
                ? "border-(--status-task-done)/40 bg-(--status-task-done)/5"
                : "border-border hover:border-foreground/30",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                <Lock className="h-4 w-4 text-(--status-task-done)" />
                {translateInstant("companyAiBilling.subscriptionOnlyTitle", {
                  defaultValue: "Subscription only",
                })}
              </span>
              {isLocked && <Badge variant="secondary">{translateInstant("Active", { defaultValue: "Active" })}</Badge>}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {translateInstant("companyAiBilling.subscriptionOnlyDescription", {
                defaultValue:
                  "Agents may only run on connected ChatGPT / Claude subscriptions. Paid API keys, paid Google credits, and Cloud hosted / OpenRouter credits are blocked. If the subscription hits a limit, runs fail closed with zero overages.",
              })}
            </p>
          </button>

          <button
            type="button"
            disabled={isSaving || !onChangePolicy}
            onClick={() => {
              if (isLocked) {
                setConfirmRelax(true);
              } else {
                onChangePolicy?.("allow_paid");
              }
            }}
            className={cn(
              "rounded-xl border p-4 text-left transition-colors disabled:opacity-60",
              !isLocked
                ? "border-foreground/40 bg-muted/30"
                : "border-border hover:border-foreground/30",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                <KeyRound className="h-4 w-4 text-muted-foreground" />
                {translateInstant("companyAiBilling.allowPaidTitle", {
                  defaultValue: "Allow API keys & hosted credits",
                })}
              </span>
              {!isLocked && <Badge variant="secondary">{translateInstant("Active", { defaultValue: "Active" })}</Badge>}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {translateInstant("companyAiBilling.allowPaidDescription", {
                defaultValue:
                  "Permits BYOK API keys, Cloud hosted credits, and subscriptions. Usage-based spend is governed by dollar budget policies.",
              })}
            </p>
          </button>
        </div>

        {confirmRelax && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-(--status-task-todo)/40 bg-(--status-task-todo)/10 px-4 py-3 text-xs">
            <span>
              {translateInstant("companyAiBilling.confirmRelax", {
                defaultValue:
                  "Allowing paid API keys and hosted credits enables metered spend on this company. Continue?",
              })}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={isSaving}
                onClick={() => {
                  setConfirmRelax(false);
                  onChangePolicy?.("allow_paid");
                }}
              >
                {translateInstant("companyAiBilling.allowPaidButton", {
                  defaultValue: "Allow paid billing",
                })}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmRelax(false)}>
                {translateInstant("companyAiBilling.keepLocked", { defaultValue: "Keep locked" })}
              </Button>
            </div>
          </div>
        )}

        <div className="divide-y divide-border/60 rounded-xl border border-border/70 text-xs">
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="inline-flex items-center gap-2 text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-(--status-task-done)" />
              {displayedSubscriptionSummary}
            </span>
            <Badge variant="outline" className="border-(--status-task-done)/40 bg-(--status-task-done)/10 text-(--status-task-done)">
              {translateInstant("Allowed", { defaultValue: "Allowed" })}
            </Badge>
          </div>
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="text-muted-foreground">
              {translateInstant("companyAiBilling.meteredKeys", {
                defaultValue: "Metered API keys (OpenAI, Anthropic, Gemini, xAI, DeepSeek)",
              })}
            </span>
            <Badge variant="outline" className={cn(isLocked && "border-destructive/40 bg-destructive/10 text-destructive")}>
              {isLocked
                ? translateInstant("companyAiBilling.blockedByPolicy", { defaultValue: "Blocked by policy" })
                : translateInstant("Allowed", { defaultValue: "Allowed" })}
            </Badge>
          </div>
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="text-muted-foreground">
              {translateInstant("companyAiBilling.cloudCredits", {
                defaultValue: "Cloud hosted / OpenRouter trial & paid Google credits",
              })}
            </span>
            <Badge variant="outline" className={cn(isLocked && "border-destructive/40 bg-destructive/10 text-destructive")}>
              {isLocked
                ? translateInstant("companyAiBilling.blockedByPolicy", { defaultValue: "Blocked by policy" })
                : translateInstant("Allowed", { defaultValue: "Allowed" })}
            </Badge>
          </div>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <div className="text-destructive">{error}</div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
