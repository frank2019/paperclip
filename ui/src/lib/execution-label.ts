import { getCurrentLocale, translateInstant } from "@/i18n";

const EXECUTION_LABEL_KEYS: Record<string, string> = {
  "Queued": "executionLabel.queued",
  "Completed": "executionLabel.completed",
  "Continued in another run": "executionLabel.continuedInAnotherRun",
  "Stopped": "executionLabel.stopped",
  "Continuation cancelled": "executionLabel.continuationCancelled",
  "Continuing automatically": "executionLabel.continuingAutomatically",
  "Execution contained": "executionLabel.executionContained",
  "Continuation queued": "executionLabel.continuationQueued",
  "Finishing": "executionLabel.finishing",
  "Waiting for AI subscription": "executionLabel.waitingForAiSubscription",
  "Waiting for provider usage": "executionLabel.waitingForProviderUsage",
  "Waiting for agent files": "executionLabel.waitingForAgentFiles",
  "Waiting for workspace": "executionLabel.waitingForWorkspace",
  "Finishing shutdown": "executionLabel.finishingShutdown",
  "Retry scheduled": "executionLabel.retryScheduled",
  "Reconnecting": "executionLabel.reconnecting",
  "Checking recovery": "executionLabel.checkingRecovery",
  "Recovery needed": "executionLabel.recoveryNeeded",
  "Waiting for access": "executionLabel.waitingForAccess",
  "Waiting for answer": "executionLabel.waitingForAnswer",
  "Waiting for a reply": "executionLabel.waitingForReply",
  "Cancelled": "executionLabel.cancelled",
  "Failed": "executionLabel.failed",
  "Working": "executionLabel.working",
  "Confirming execution": "executionLabel.confirmingExecution",
  "Agent setup needs attention": "executionLabel.agentSetupNeedsAttention",
  "Waiting for agent setup": "executionLabel.waitingForAgentSetup",
  "Waiting for maintenance": "executionLabel.waitingForMaintenance",
  "Waiting for server restart": "executionLabel.waitingForServerRestart",
  "Previous run cleanup needs attention": "executionLabel.previousRunCleanupNeedsAttention",
  "Waiting for previous run to stop": "executionLabel.waitingForPreviousRunToStop",
};

const EXECUTION_COPY_KEYS: Record<string, string> = {
  "The task changed before this continuation started, so it was not started.": "executionLabel.copy.continuationInvalidated",
  "Paperclip continues the task in a fresh run from its saved work.": "executionLabel.copy.freshRunFromSavedWork",
  "The original execution was contained and its action outcomes reviewed. Use Retry to request another attempt.": "executionLabel.copy.containedOutcomesReviewed",
  "The previous execution is reconciled. Its continuation is queued for delivery.": "executionLabel.copy.previousExecutionReconciled",
  "Waiting for the AI subscription's current execution to finish; the scheduled check will revalidate access.": "executionLabel.copy.waitingForAiSubscription",
  "Waiting for another run of this agent to finish with its files; this task continues automatically.": "executionLabel.copy.waitingForAgentFiles",
  "Waiting for the live workspace holder to finish; the scheduled check will revalidate ownership.": "executionLabel.copy.waitingForWorkspace",
  "The work and waiting state are saved. Paperclip is confirming shutdown before continuing.": "executionLabel.copy.confirmingShutdown",
  "Checking that the previous provider stopped and its action outcomes are known before continuing.": "executionLabel.copy.checkingPreviousProvider",
  "Verify the stopped session and its saved work before starting a new attempt.": "executionLabel.copy.verifyStoppedSession",
  "The agent finished its turn and is waiting for a reply. Comment on the task or change its status to continue.": "executionLabel.copy.finishedTurnWaitingForReply",
  "Send a new message to continue from saved work.": "executionLabel.copy.sendNewMessage",
  "Muse has not accepted this assignment yet.": "executionLabel.copy.museNotAccepted",
  "The assignment is offered. Waiting for the external agent to accept it.": "executionLabel.copy.assignmentOffered",
  "Open the agent's Harness / Runtime settings to repair its configuration, then retry verification.": "executionLabel.copy.repairAgentSetup",
  "This turn starts automatically after the agent finishes setup and verification.": "executionLabel.copy.startsAfterSetup",
  "This turn will start automatically when maintenance finishes.": "executionLabel.copy.startsAfterMaintenance",
  "The server is restarting for an update. This turn starts automatically on the replacement server.": "executionLabel.copy.serverRestartingForUpdate",
  "The server restarted and is finishing recovery. This turn starts automatically when recovery completes.": "executionLabel.copy.serverRestartedRecovering",
  "The previous run's cleanup did not finish automatically. Inspect or reconcile the previous run before this turn can start.": "executionLabel.copy.previousRunCleanupIncomplete",
  "The previous run on this task is still releasing its runner. This turn starts automatically when it settles.": "executionLabel.copy.previousRunReleasingRunner",
};

const PROVIDER_RECHECK_AT_RE =
  /^Paperclip will recheck the agent's provider usage limit at (.+) before starting work\. The provider may still refuse it\. To continue sooner, restore the provider allowance or change the agent's AI connection, then start a manual run\.$/;
const ROUTINE_HOLDER_COPY_RE =
  /^This routine runs one task at a time and (.+) is still open with its run\. This task starts automatically when that one finishes\.$/;
const AGENT_QUEUE_COPY_RE =
  /^(.+) is running (\d+) of (\d+) tasks at once\. This task is (\d+) of (\d+) in line and starts automatically when a slot frees\.$/;

export function localizeExecutionLabel(label: string): string {
  const key = EXECUTION_LABEL_KEYS[label];
  if (key) return translateInstant(key, { defaultValue: label });
  const waitingFor = /^Waiting for (.+)$/.exec(label);
  if (waitingFor) {
    return translateInstant("executionLabel.waitingFor", {
      name: waitingFor[1],
      defaultValue: label,
    });
  }
  return translateInstant(label, { defaultValue: label });
}

export function localizeExecutionCopy(text: string | null | undefined): string | null {
  if (!text) return null;
  const key = EXECUTION_COPY_KEYS[text];
  if (key) return translateInstant(key, { defaultValue: text });
  if (text === "Paperclip will recheck the agent's provider usage limit when its scheduled check is due before starting work. The provider may still refuse it. To continue sooner, restore the provider allowance or change the agent's AI connection, then start a manual run.") {
    return translateInstant("executionLabel.copy.providerRecheckDue", { defaultValue: text });
  }
  const providerRecheckAt = PROVIDER_RECHECK_AT_RE.exec(text);
  if (providerRecheckAt) {
    return translateInstant("executionLabel.copy.providerRecheckAt", {
      time: providerRecheckAt[1],
      defaultValue: text,
    });
  }
  const routineHolder = ROUTINE_HOLDER_COPY_RE.exec(text);
  if (routineHolder) {
    return routineHolder[1] === "another of its tasks"
      ? translateInstant("executionLabel.copy.routineOtherTask", { defaultValue: text })
      : translateInstant("executionLabel.copy.routineHolder", {
          holder: routineHolder[1],
          defaultValue: text,
        });
  }
  const agentQueue = AGENT_QUEUE_COPY_RE.exec(text);
  if (agentQueue) {
    return translateInstant("executionLabel.copy.agentQueue", {
      agentName: agentQueue[1],
      running: agentQueue[2],
      max: agentQueue[3],
      position: agentQueue[4],
      queued: agentQueue[5],
      defaultValue: text,
    });
  }
  return translateInstant(text, { defaultValue: text });
}

const LIVENESS_REASON_EXACT_KEYS: Record<string, string> = {
  "Run output declared a concrete blocker": "issueRunLedger.livenessReason.concreteBlocker",
  "Run described future work that is not safe to auto-continue": "issueRunLedger.livenessReason.futureWorkNotSafeToAutoContinue",
  "Run described runnable future work without concrete action evidence": "issueRunLedger.livenessReason.futureWorkWithoutEvidence",
  "Issue status is blocked": "issueRunLedger.livenessReason.issueStatusBlocked",
  "Run produced useful output but no concrete action evidence": "issueRunLedger.livenessReason.usefulOutputNoEvidence",
  "Issue is done": "issueRunLedger.livenessReason.issueIsDone",
  "Issue is cancelled": "issueRunLedger.livenessReason.issueIsCancelled",
  "Run succeeded without useful output or concrete action evidence": "issueRunLedger.livenessReason.succeededWithoutUsefulOutput",
  "Run succeeded without useful output": "issueRunLedger.livenessReason.succeededWithoutOutput",
  "Run interrupted": "issueRunLedger.livenessReason.runInterrupted",
  "Waiting for provider authentication repair": "issueRunLedger.livenessReason.waitingForProviderAuthRepair",
  "Waiting for GitHub connection": "issueRunLedger.livenessReason.waitingForGitHubConnection",
  "unmanaged background task stopped; no durable live path": "issueRunLedger.livenessReason.unmanagedBackgroundTaskStopped",
  "Explicit planning mode or a saved plan revision is exempt from plan-only classification": "issueRunLedger.livenessReason.planExempt",
  "Run ended without concrete progress": "issueRunLedger.livenessReason.runEndedWithoutConcreteProgress",
};

const LIVENESS_EVIDENCE_UNITS: Array<[RegExp, string]> = [
  [/^(\d+) issue comment\(s\)$/, "issueRunLedger.livenessEvidence.issueComment"],
  [/^(\d+) document revision\(s\)$/, "issueRunLedger.livenessEvidence.documentRevision"],
  [/^(\d+) work product\(s\)$/, "issueRunLedger.livenessEvidence.workProduct"],
  [/^(\d+) workspace operation\(s\)$/, "issueRunLedger.livenessEvidence.workspaceOperation"],
  [/^(\d+) activity event\(s\)$/, "issueRunLedger.livenessEvidence.activityEvent"],
  [/^(\d+) tool\/action event\(s\)$/, "issueRunLedger.livenessEvidence.toolActionEvent"],
];

function localizeLivenessEvidence(evidence: string): string {
  return evidence
    .split(", ")
    .map((part) => {
      for (const [pattern, key] of LIVENESS_EVIDENCE_UNITS) {
        const match = pattern.exec(part);
        if (match) return translateInstant(key, { count: Number(match[1]), defaultValue: part });
      }
      return part;
    })
    .join(translateInstant("issueRunLedger.livenessEvidence.separator", { defaultValue: ", " }));
}

export function localizeLivenessReason(reason: string | null | undefined): string | null {
  if (!reason) return null;
  const exhaustedSuffix = "; continuation attempts exhausted";
  if (reason.endsWith(exhaustedSuffix)) {
    const base = localizeLivenessReason(reason.slice(0, -exhaustedSuffix.length)) ?? "";
    return translateInstant("issueRunLedger.livenessReason.continuationAttemptsExhausted", {
      reason: base,
      defaultValue: reason,
    });
  }
  const exact = LIVENESS_REASON_EXACT_KEYS[reason];
  if (exact) return translateInstant(exact, { defaultValue: reason });
  const endedWithCode = /^Run ended with (.+) \(([^)]+)\)$/.exec(reason);
  if (endedWithCode) {
    return translateInstant("issueRunLedger.livenessReason.runEndedWithCode", {
      status: endedWithCode[1],
      code: endedWithCode[2],
      defaultValue: reason,
    });
  }
  const endedWithStatus = /^Run ended with (.+)$/.exec(reason);
  if (endedWithStatus) {
    return translateInstant("issueRunLedger.livenessReason.runEndedWithStatus", {
      status: endedWithStatus[1],
      defaultValue: reason,
    });
  }
  const interruptedWithCode = /^Run interrupted \(([^)]+)\)$/.exec(reason);
  if (interruptedWithCode) {
    return translateInstant("issueRunLedger.livenessReason.runInterruptedWithCode", {
      code: interruptedWithCode[1],
      defaultValue: reason,
    });
  }
  const evidence = /^Run produced concrete action evidence: (.+)$/.exec(reason);
  if (evidence) {
    return translateInstant("issueRunLedger.livenessReason.concreteActionEvidence", {
      evidence: localizeLivenessEvidence(evidence[1]),
      defaultValue: reason,
    });
  }
  return reason;
}

export function localizeStatusLabel(status: string): string {
  const fallback = status.replace(/_/g, " ");
  if (getCurrentLocale() === "en") return fallback;
  return translateInstant(`status.${status}`, { defaultValue: fallback });
}
