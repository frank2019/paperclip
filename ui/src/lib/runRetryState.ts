import { translateInstant } from "@/i18n";
import { brandChipBadge } from "./status-colors";
import { uiStyle } from "./ui-refresh";
import { formatDateTime } from "./utils";

type RetryAwareRun = {
  status: string;
  retryOfRunId?: string | null;
  scheduledRetryAt?: string | Date | null;
  scheduledRetryAttempt?: number | null;
  scheduledRetryReason?: string | null;
  retryExhaustedReason?: string | null;
  contextSnapshot?: Record<string, unknown> | null;
};

export type RunRetryStateSummary = {
  kind: "scheduled" | "exhausted" | "attempted";
  badgeLabel: string;
  tone: string;
  detail: string | null;
  secondary: string | null;
  retryOfRunId: string | null;
};

const RETRY_REASON_KEYS: Record<string, string> = {
  native_provider_overloaded: "runRetryState.reason.nativeProviderOverloaded",
  ai_connection_pool_wait: "runRetryState.reason.aiConnectionPoolWait",
  provider_limit_wait: "runRetryState.reason.providerLimitWait",
  transient_failure: "runRetryState.reason.transientFailure",
  missing_issue_comment: "runRetryState.reason.missingIssueComment",
  process_lost: "runRetryState.reason.processLost",
  assignment_recovery: "runRetryState.reason.assignmentRecovery",
  issue_continuation_needed: "runRetryState.reason.issueContinuationNeeded",
  max_turns_continuation: "runRetryState.reason.maxTurnsContinuation",
  interrupted_preparation: "runRetryState.reason.interruptedPreparation",
  server_restart: "runRetryState.reason.serverRestart",
  storage_unavailable_wait: "runRetryState.reason.storageUnavailableWait",
  ai_connection_busy: "runRetryState.reason.aiConnectionBusy",
  agent_directory_wait: "runRetryState.reason.agentDirectoryWait",
  workspace_busy: "runRetryState.reason.workspaceBusy",
  runtime_update_wait: "runRetryState.reason.runtimeUpdateWait",
  runner_revision_wait: "runRetryState.reason.runnerRevisionWait",
  environment_provider_wait: "runRetryState.reason.environmentProviderWait",
  interaction_continuation_infra_retry: "runRetryState.reason.interactionContinuationInfraRetry",
  native_safe_replacement: "runRetryState.reason.nativeSafeReplacement",
};

function readNonEmptyString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function joinFragments(parts: Array<string | null>) {
  const filtered = parts.filter((part): part is string => Boolean(part));
  return filtered.length > 0 ? filtered.join(" · ") : null;
}

export function formatRetryReason(reason: string | null | undefined) {
  const normalized = readNonEmptyString(reason);
  if (!normalized) return null;
  const key = RETRY_REASON_KEYS[normalized];
  return key ? translateInstant(key) : normalized.replace(/_/g, " ");
}

export function describeRunRetryState(run: RetryAwareRun): RunRetryStateSummary | null {
  const attempt =
    typeof run.scheduledRetryAttempt === "number" && Number.isFinite(run.scheduledRetryAttempt) && run.scheduledRetryAttempt > 0
      ? run.scheduledRetryAttempt
      : null;
  const attemptLabel = attempt ? translateInstant("runRetryState.attempt", { attempt }) : null;
  const isLegacyProviderLimitWait =
    run.scheduledRetryReason === "ai_connection_pool_wait" &&
    run.contextSnapshot?.wakeReason === "provider_limit_retry";
  const effectiveRetryReason = isLegacyProviderLimitWait
    ? "provider_limit_wait"
    : run.scheduledRetryReason;
  const reasonLabel = formatRetryReason(effectiveRetryReason);
  const retryOfRunId = readNonEmptyString(run.retryOfRunId);
  const exhaustedReason = readNonEmptyString(run.retryExhaustedReason);
  const dueAt = run.scheduledRetryAt ? formatDateTime(run.scheduledRetryAt) : null;
  const isMaxTurnContinuation = effectiveRetryReason === "max_turns_continuation";
  const hasRetryMetadata =
    Boolean(retryOfRunId)
    || Boolean(reasonLabel)
    || Boolean(dueAt)
    || Boolean(attemptLabel)
    || Boolean(exhaustedReason);

  if (!hasRetryMetadata) return null;

  if (run.status === "scheduled_retry") {
    return {
      kind: "scheduled",
      badgeLabel: effectiveRetryReason === "provider_limit_wait"
        ? translateInstant("runRetryState.providerUsageLimit")
        : effectiveRetryReason === "ai_connection_pool_wait"
          ? translateInstant("runRetryState.poolExhausted")
          : isMaxTurnContinuation
            ? translateInstant("runRetryState.continuationScheduled")
            : translateInstant("runRetryState.retryScheduled"),
      tone: uiStyle("border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300", brandChipBadge.blue),
      detail: joinFragments([attemptLabel, reasonLabel]),
      secondary: dueAt
        ? translateInstant(isMaxTurnContinuation ? "runRetryState.nextContinuationAt" : "runRetryState.nextRetryAt", { date: dueAt })
        : translateInstant(isMaxTurnContinuation ? "runRetryState.nextContinuationPending" : "runRetryState.nextRetryPending"),
      retryOfRunId,
    };
  }

  if (exhaustedReason) {
    return {
      kind: "exhausted",
      badgeLabel: translateInstant(isMaxTurnContinuation ? "runRetryState.continuationExhausted" : "runRetryState.retryExhausted"),
      tone: uiStyle("border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300", brandChipBadge.amber),
      detail: joinFragments([attemptLabel, reasonLabel, translateInstant("runRetryState.automaticRetriesExhausted")]),
      secondary: exhaustedReason.includes("Manual intervention required")
        ? exhaustedReason
        : translateInstant("runRetryState.manualInterventionRequired", { reason: exhaustedReason }),
      retryOfRunId,
    };
  }

  return {
    kind: "attempted",
    badgeLabel: translateInstant(isMaxTurnContinuation ? "runRetryState.continuedRun" : "runRetryState.retriedRun"),
    tone: uiStyle("border-slate-500/20 bg-slate-500/10 text-slate-700 dark:text-slate-300", brandChipBadge.gray),
    detail: joinFragments([attemptLabel, reasonLabel]),
    secondary: null,
    retryOfRunId,
  };
}
