import { translateInstant } from "@/i18n";
import { useLayoutEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AGENT_DETAIL_STALE_TIME_MS,
  agentLifecycleQueryKey,
  fetchAgentDetailWithAliases,
  getFreshSeededAgentDetail,
} from "../lib/agent-detail-query";
import type { Agent, AgentLifecycleState } from "@paperclipai/shared";
import { Loader2, Pause } from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

const PHASE_TRANSLATION_KEYS = {
  preparing: "agentLifecycle.phase.preparing",
  verifying: "agentLifecycle.phase.verifying",
  pausing: "agentLifecycle.phase.pausing",
  resuming: "agentLifecycle.phase.resuming",
  terminating: "agentLifecycle.phase.terminating",
  cleaning_up: "agentLifecycle.phase.cleaning_up",
} as const;

const FAILED_PHASE_TRANSLATION_KEYS = {
  preparing: "agentLifecycle.failed.preparing",
  verifying: "agentLifecycle.failed.verifying",
  pausing: "agentLifecycle.failed.pausing",
  resuming: "agentLifecycle.failed.resuming",
  terminating: "agentLifecycle.failed.terminating",
  cleaning_up: "agentLifecycle.failed.cleaning_up",
} as const;

const LIFECYCLE_STEP_KEYS: Record<string, string> = {
  "Agent preparation": "agentLifecycle.step.agentPreparation",
  "Execution configuration check": "agentLifecycle.step.executionConfigCheck",
  "Stopping agent execution": "agentLifecycle.step.stoppingExecution",
  "Starting agent resources": "agentLifecycle.step.startingResources",
  "Agent resource cleanup": "agentLifecycle.step.resourceCleanup",
  "Agent setup": "agentLifecycle.step.setup",
};

const LIFECYCLE_STAGE_KEYS: Record<string, string> = {
  "required plugin step": "agentLifecycle.stage.requiredPluginStep",
  "finding required plugins": "agentLifecycle.stage.findingPlugins",
  "saving progress": "agentLifecycle.stage.savingProgress",
};

const LIFECYCLE_REASON_KEYS: Record<string, string> = {
  "Set the responsible user before selecting this agent's AI connection.": "agentLifecycle.reason.aiConnectionResponsibleUserMissing",
  "Connect an AI account and choose the responsible user's personal default for this provider.": "agentLifecycle.reason.aiConnectionDefaultMissing",
  "The selected AI connection is unavailable. Choose an available connection in Configuration.": "agentLifecycle.reason.aiConnectionMissing",
  "Choose an AI connection compatible with this agent's harness and model in Configuration.": "agentLifecycle.reason.aiConnectionIncompatible",
  "Reconnect or validate the selected AI account in Configuration.": "agentLifecycle.reason.aiConnectionUnavailable",
  "The credential is not shared with the responsible user. Ask its owner for access or choose an authorized connection.": "agentLifecycle.reason.aiConnectionCredentialNotShared",
  "The execution test did not pass. Open Configuration and run the agent test to inspect the failed checks.": "agentLifecycle.reason.harnessTestFailed",
  "This agent's environment requires a managed AI connection and an isolated Runner home. Check both in Configuration, then retry.": "agentLifecycle.reason.aiConnectionRequired",
  "Authentication failed. Check the agent's AI connection or sign in to its execution tool, then retry.": "agentLifecycle.reason.harnessAuthFailed",
  "The agent's AI account does not have permission to run this request. Check the account's access or choose another AI connection in Configuration, then retry.": "agentLifecycle.reason.harnessPermissionDenied",
  "The agent's AI account has no usage remaining. Check the account's plan limits or credits, or choose another AI connection in Configuration, then retry.": "agentLifecycle.reason.harnessQuotaExhausted",
  "The selected model is unavailable. Choose a model supported by the agent's AI connection in Configuration, then retry.": "agentLifecycle.reason.harnessModelUnavailable",
  "The execution command was not found. Check the command and its installation in the agent's environment, then retry.": "agentLifecycle.reason.harnessCommandUnavailable",
  "The working directory is unavailable. Check the working directory in Configuration, then retry.": "agentLifecycle.reason.harnessCwdInvalid",
  "The agent's AI account is temporarily rate limited. Paperclip will retry automatically. If this continues, run the agent test in Configuration.": "agentLifecycle.reason.harnessRateLimited",
  "The AI provider is temporarily unavailable. Paperclip will retry automatically. If this continues, run the agent test in Configuration.": "agentLifecycle.reason.harnessProviderOverloaded",
  "The execution test timed out. Paperclip will retry automatically. If this continues, run the agent test in Configuration.": "agentLifecycle.reason.harnessProbeTimedOut",
  "The execution test did not return the expected response. Run the agent test in Configuration to inspect the failed checks.": "agentLifecycle.reason.harnessProbeUnexpectedOutput",
  "The execution test keeps stopping before it finishes, so this agent cannot start yet. Your AI account was not checked. Paperclip will keep trying automatically. To try sooner, choose Retry now.": "agentLifecycle.reason.harnessTestInterrupted",
  "The remote Runner is being updated to match this Paperclip version. Paperclip will check again automatically.": "agentLifecycle.reason.runnerRevisionMismatch",
  "The test environment is unavailable. Check the agent's environment in Configuration. Paperclip will retry automatically.": "agentLifecycle.reason.testEnvironmentUnavailable",
  "A required plugin is unavailable. Check the plugin's status in Settings. Paperclip will retry automatically.": "agentLifecycle.reason.requiredPluginUnavailable",
  "A required plugin returned an invalid result. Check the plugin's status in Settings. Paperclip will retry automatically.": "agentLifecycle.reason.invalidLifecycleResult",
};

function phaseLabel(state: keyof typeof phases): string {
  const fallback = phases[state][0];
  return translateInstant(`${PHASE_TRANSLATION_KEYS[state]}.title`, { defaultValue: fallback });
}

function phaseDescription(state: keyof typeof phases): string | undefined {
  const fallback = phases[state][1];
  if (!fallback) return undefined;
  return translateInstant(`${PHASE_TRANSLATION_KEYS[state]}.description`, { defaultValue: fallback });
}

function failedPhaseLabel(state: keyof typeof failedPhases): string {
  const fallback = failedPhases[state];
  return translateInstant(FAILED_PHASE_TRANSLATION_KEYS[state], { defaultValue: fallback });
}

function localizeLifecycleError(message: string): string {
  const retrySuffix =
    " Automatic verification is paused. Update Configuration or choose Retry now.";
  const hasRetrySuffix = message.endsWith(retrySuffix);
  const core = hasRetrySuffix ? message.slice(0, -retrySuffix.length) : message;
  const match = /^(.+?) failed\. (.+)$/.exec(core);
  if (!match) return message;
  const [, stepWithStage, reason] = match;
  const separator = stepWithStage.lastIndexOf(": ");
  const baseStep = separator >= 0 ? stepWithStage.slice(0, separator) : stepWithStage;
  const stage = separator >= 0 ? stepWithStage.slice(separator + 2) : null;
  const stepKey = LIFECYCLE_STEP_KEYS[baseStep];
  if (!stepKey) return message;
  let stepLabel = translateInstant(stepKey, { defaultValue: baseStep });
  if (stage) {
    const stageKey = LIFECYCLE_STAGE_KEYS[stage];
    stepLabel += `: ${stageKey ? translateInstant(stageKey, { defaultValue: stage }) : stage}`;
  }
  const reasonKey =
    LIFECYCLE_REASON_KEYS[reason] ?? "agentLifecycle.reason.fallback";
  const reasonLabel = translateInstant(reasonKey, { defaultValue: reason });
  const translated = translateInstant("agentLifecycle.error.failed", {
    step: stepLabel,
    reason: reasonLabel,
    defaultValue: "{{step}} failed. {{reason}}",
  });
  return hasRetrySuffix
    ? `${translated} ${translateInstant("agentLifecycle.error.retrySuffix", {
        defaultValue: retrySuffix.trim(),
      })}`
    : translated;
}

const phases = {
  preparing: ["Preparing agent", "Required resources are being prepared. Work stays queued."],
  verifying: ["Verifying agent", "The agent's environment is starting and its configuration is being checked. This can take a few minutes. Work stays queued."],
  pausing: ["Pausing agent"],
  resuming: ["Resuming agent"],
  terminating: ["Terminating agent", "Stopping execution before resource cleanup."],
  cleaning_up: ["Cleaning up agent", "Required resources are being removed. Termination is not complete."],
} satisfies Partial<Record<AgentLifecycleState, [string, string?]>>;

const failedPhases = {
  preparing: "Agent preparation failed", verifying: "Agent verification failed",
  pausing: "Agent pause failed", resuming: "Agent resume failed",
  terminating: "Agent termination failed", cleaning_up: "Agent cleanup failed",
};

function pendingPhase(state?: AgentLifecycleState) {
  return state && state in phases ? phases[state as keyof typeof phases] : undefined;
}

export function agentSetupInProgress(state?: AgentLifecycleState) {
  return state === "preparing" || state === "pausing" || state === "resuming";
}

export function agentLifecycleRefetchInterval(state?: AgentLifecycleState): number | false {
  return pendingPhase(state) ? 2_000 : false;
}

export type KeyCreationBlockReason = "setup" | "pending_approval" | "terminated";

export interface AgentKeyLifecycleInput {
  status: string;
  pauseReason?: string | null;
  lifecycleState?: string | null;
  lifecycleHolds?: readonly string[] | null;
}

const TERMINAL_LIFECYCLE_STATES = new Set([
  "terminating",
  "cleaning_up",
  "terminated",
  "rejected",
]);

export function keyCreationBlockReasonFor(
  agent: AgentKeyLifecycleInput,
): KeyCreationBlockReason | null {
  const isTerminalLifecycle =
    agent.status === "terminated" ||
    (agent.lifecycleState != null && TERMINAL_LIFECYCLE_STATES.has(agent.lifecycleState));
  const hasSetupHold =
    agent.lifecycleHolds?.includes("setup") || agent.pauseReason === "setup";

  if (hasSetupHold && !isTerminalLifecycle) {
    return "setup";
  }
  if (agent.status === "pending_approval") {
    return "pending_approval";
  }
  if (agent.status === "terminated") {
    return "terminated";
  }
  return null;
}

/** Poll lifecycle fields without refreshing the record used by editable forms. */
export function useAgentLifecycleStatus(agent?: Agent, options?: { initialDataUpdatedAt?: number }) {
  const queryClient = useQueryClient();
  const initialDataUpdatedAt = options?.initialDataUpdatedAt;
  const explicitSeed = typeof initialDataUpdatedAt === "number" && initialDataUpdatedAt > 0;
  const seededDetail = agent && !explicitSeed ? getFreshSeededAgentDetail(queryClient, agent) : undefined;
  const resolvedInitialDataUpdatedAt = explicitSeed ? initialDataUpdatedAt : seededDetail?.dataUpdatedAt;
  const hasFreshSeed = Boolean(
    agent && typeof resolvedInitialDataUpdatedAt === "number" && resolvedInitialDataUpdatedAt > 0,
  );
  return useQuery({
    queryKey: agentLifecycleQueryKey(agent?.id ?? "", agent?.companyId),
    queryFn: () =>
      fetchAgentDetailWithAliases(queryClient, agent!.id, agent!.companyId, {
        seedDetailCache: false,
        urlKey: agent!.urlKey,
      }),
    enabled: Boolean(agent),
    staleTime: AGENT_DETAIL_STALE_TIME_MS,
    refetchOnWindowFocus: false,
    refetchIntervalInBackground: false,
    ...(hasFreshSeed
      ? {
          initialData: seededDetail?.data ?? agent,
          initialDataUpdatedAt: resolvedInitialDataUpdatedAt,
        }
      : {}),
    select: current => ({ status: current.status, pauseReason: current.pauseReason, pausedAt: current.pausedAt, lifecycleState: current.lifecycleState,
      lifecycleHolds: current.lifecycleHolds, lifecycleVersion: current.lifecycleVersion, lifecycleError: current.lifecycleError }),
    refetchInterval: query => agentLifecycleRefetchInterval(query.state.data?.lifecycleState ?? agent?.lifecycleState),
  });
}

type PauseState = "pausing" | "paused" | "resuming";

export function AgentPausePill({ state }: { state?: PauseState }) {
  const shell = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const element = shell.current;
    const label = element?.querySelector<HTMLElement>('[data-active="true"]');
    if (!element || !label) return;
    const measure = () => element.style.setProperty("--pause-label-width", `${label.getBoundingClientRect().width}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(label);
    return () => observer.disconnect();
  }, [state]);

  return (
    <span role="status" aria-live="polite" className="relative inline-flex shrink-0 items-center">
      <span className="sr-only">{state === "paused" ? translateInstant("Paused", { defaultValue: "Paused" }) : state && phaseLabel(state)}</span>
      <span ref={shell} aria-hidden="true" data-visible={Boolean(state)}
        className="agent-pause-status relative inline-flex h-6 min-w-6 items-center overflow-hidden rounded-full bg-secondary px-2 text-xs font-medium whitespace-nowrap text-secondary-foreground">
        {(["pausing", "paused", "resuming"] as const).map((phase) => {
          const label =
            phase === "paused"
              ? translateInstant("Paused", { defaultValue: "Paused" })
              : phaseLabel(phase);
          const Icon = phase === "paused" ? Pause : Loader2;
          return (
            <span key={phase} data-active={phase === state} className="agent-pause-label absolute inset-y-0 left-2 flex w-max items-center gap-1">
              <Icon className={phase !== "paused" && phase === state ? "size-3 motion-safe:animate-spin" : "size-3"} />
              {label}
            </span>
          );
        })}
      </span>
    </span>
  );
}

export function AgentLifecycleStatus({ agent, onRetry, retryPending, refreshError = false }: {
  agent: Pick<Agent, "lifecycleState" | "lifecycleError">;
  onRetry: () => void;
  retryPending: boolean;
  refreshError?: boolean;
}) {
  const inline = !agent.lifecycleError && (agent.lifecycleState === "pausing" || agent.lifecycleState === "resuming");
  const phase = inline ? undefined : pendingPhase(agent.lifecycleState);
  if (!phase && !refreshError) return null;
  return <div role="status" aria-live="polite" className="space-y-2 text-sm">
    {refreshError && <p className="text-destructive">{translateInstant("Could not refresh agent lifecycle status.")}</p>}
    {phase && <div className="flex flex-wrap items-center gap-2">
      <Badge variant={agent.lifecycleError ? "destructive" : "secondary"}>
        {!agent.lifecycleError && <Loader2 aria-hidden="true" className="mr-1 size-3 animate-spin motion-reduce:animate-none" />}
        {agent.lifecycleError
          ? failedPhaseLabel(agent.lifecycleState as keyof typeof failedPhases)
          : phaseLabel(agent.lifecycleState as keyof typeof phases)}
      </Badge>
      {!agent.lifecycleError && phase[1] && (
        <span className="text-muted-foreground">
          {phaseDescription(agent.lifecycleState as keyof typeof phases)}
        </span>
      )}
    </div>}
    {phase && agent.lifecycleError && <div className="flex flex-wrap items-center gap-2 text-destructive">
      <span>{localizeLifecycleError(agent.lifecycleError)}</span>
      <Button variant="outline" size="sm" disabled={retryPending} onClick={onRetry}>
        {retryPending ? translateInstant("Retrying…", { defaultValue: "Retrying…" }) : translateInstant("issueScheduledRetry.retryNow", { defaultValue: "Retry now" })}
      </Button>
    </div>}
    {phase && agent.lifecycleError && (
      <p className="text-muted-foreground">
        {agent.lifecycleState === "verifying" || agent.lifecycleState === "resuming"
          ? translateInstant("agentLifecycle.retry.verifyingHint", {
              defaultValue: "Retry now checks the saved configuration again immediately.",
            })
          : translateInstant("agentLifecycle.retry.autoHint", {
              defaultValue: "Paperclip retries automatically; Retry now checks again immediately.",
            })}
      </p>
    )}
  </div>;
}
