import { googleWorkspaceToolTitle, type Agent } from "@paperclipai/shared";
import { getCurrentLocale, translateInstant } from "@/i18n";
import type { CompanyUserProfile } from "./company-members";
import { formatReviewPolicyValue } from "./review-policy";

type ActivityDetails = Record<string, unknown> | null | undefined;

type ActivityParticipant = {
  type: "agent" | "user";
  agentId?: string | null;
  userId?: string | null;
};

type ActivityIssueReference = {
  id?: string | null;
  identifier?: string | null;
  title?: string | null;
};

interface ActivityFormatOptions {
  agentMap?: Map<string, Agent>;
  userProfileMap?: Map<string, CompanyUserProfile>;
  currentUserId?: string | null;
}

type LocalizedActivityLabel = {
  key: string;
  defaultValue: string;
};

function localize(key: string, defaultValue: string, options?: Record<string, string | number>): string {
  if (getCurrentLocale() === "en") return defaultValue;
  const placeholder = "\u0000missing\u0000";
  const translated = translateInstant(key, { ...options, defaultValue: placeholder });
  if (translated !== placeholder) return translated;
  return translateInstant(defaultValue, { ...options, defaultValue });
}

const ACTIVITY_ROW_VERBS: Record<string, string> = {
  "issue.created": "created",
  "issue.updated": "updated",
  "issue.read_marked": "read",
  "issue.read_unmarked": "marked unread",
  "issue.checked_out": "checked out",
  "issue.released": "released",
  "issue.comment_added": "commented on",
  "issue.comment_cancelled": "cancelled a queued comment on",
  "issue.queued_comment_edited": "edited a queued comment on",
  "issue.queued_comments_reordered": "reordered queued comments on",
  "issue.queued_comment_discarded": "discarded a queued comment on",
  "issue.comment_deleted": "deleted a comment on",
  "issue.attachment_added": "attached file to",
  "issue.attachment_removed": "removed attachment from",
  "issue.document_created": "created document for",
  "issue.document_updated": "updated document on",
  "issue.document_locked": "locked document on",
  "issue.document_unlocked": "unlocked document on",
  "issue.document_deleted": "deleted document from",
  "issue.monitor_scheduled": "scheduled monitor on",
  "issue.monitor_triggered": "triggered monitor for",
  "issue.monitor_cleared": "cleared monitor on",
  "issue.monitor_skipped": "skipped monitor for",
  "issue.monitor_exhausted": "exhausted monitor on",
  "issue.monitor_recovery_wake_queued": "queued monitor recovery for",
  "issue.monitor_recovery_issue_created": "created monitor recovery for",
  "issue.monitor_escalated_to_board": "escalated monitor for",
  "issue.commented": "commented on",
  "issue.deleted": "deleted",
  "issue.successful_run_handoff_required": "flagged missing next step on",
  "issue.successful_run_handoff_resolved": "recorded next step chosen on",
  "issue.successful_run_handoff_escalated": "escalated missing next step on",
  "issue.accepted_plan_decomposition_updated": "updated accepted-plan decomposition on",
  "issue.recovery_action_opened": "opened a recovery action on",
  "issue.workspace_recovered": "recovered saved work for",
  "issue.retry_continued_from_saved_work": "continued from saved work on",
  "issue.workspace_recovery_requested": "requested workspace recovery for",
  "issue.previous_run_files_waiting": "is still working to save the previous run's files on",
  "issue.previous_run_files_lost": "continued from the last save on",
  "issue.recovery_action_resolved": "resolved the recovery action on",
  "issue.recovery_action_escalated": "escalated the recovery action on",
  "agent.created": "created",
  "agent.updated": "updated",
  "agent.paused": "paused",
  "agent.resumed": "resumed",
  "agent.error_cleared": "cleared error on",
  "agent.terminated": "terminated",
  "agent.key_created": "created API key for",
  "agent.budget_updated": "updated budget for",
  "agent.runtime_session_reset": "reset session for",
  "heartbeat.invoked": "invoked heartbeat for",
  "heartbeat.cancelled": "cancelled heartbeat for",
  "heartbeat.output_stale_source_resolved": "system-folded stale run on",
  "heartbeat.output_stale_recovery_recursion_refused": "refused recovery-on-recovery for",
  "approval.created": "requested approval",
  "approval.approved": "approved",
  "approval.rejected": "rejected",
  // Interaction outcomes (PAP-16506). An agent may now resolve one — including a
  // review of its own work — so these must read as outcomes in the feed instead
  // of falling through to the raw "issue thread interaction accepted" action id.
  // `details.interactionKind` sharpens the wording; see INTERACTION_OUTCOME_LABELS.
  "issue.thread_interaction_created": "asked for a decision on",
  "issue.thread_interaction_accepted": "accepted the request on",
  "issue.thread_interaction_rejected": "rejected the request on",
  "issue.thread_interaction_answered": "answered the request on",
  "issue.thread_interaction_withdrawn": "withdrew the request on",
  "issue.thread_interaction_cancelled": "cancelled the request on",
  "issue.thread_interaction_skipped": "skipped the request on",
  "issue.thread_interaction_dismissed": "deferred the request on",
  "issue.thread_interaction_expired": "expired the request on",
  "issue.thread_interaction_item_verdicts_submitted": "submitted verdicts on",
  "issue.thread_interaction_decision_submitted": "submitted a decision on",
  "issue.stalled_review_decided": "recorded a review verdict on",
  "project.created": "created",
  "project.updated": "updated",
  "project.deleted": "deleted",
  "goal.created": "created",
  "goal.updated": "updated",
  "goal.deleted": "deleted",
  "cost.reported": "reported cost for",
  "cost.recorded": "recorded cost for",
  "company.created": "created organization",
  "company.updated": "updated organization",
  "company.archived": "archived",
  "company.reactivated": "reactivated",
  "company.budget_updated": "updated budget for",
  "audit.exported": "exported the agent audit log for",
  "tool_app.connected": "connected",
  "tool_app.oauth_connected": "connected credentials for",
  "tool_app.oauth_failed": "failed to connect credentials for",
  "tool_app.oauth_access_finalized": "finished credential access for",
  "tool_app.finished": "finished setup for",
  "tool_app.reconnected": "reconnected",
  "tool_application.archived": "removed",
  "tool_connection.created": "created",
  "tool_connection.updated": "updated",
  "tool_connection.archived": "removed",
  "tool_connection.sign_in_cancelled": "cancelled sign-in for",
  "tool_connection.catalog_refresh": "refreshed actions for",
  "tool_connection.installs_synced": "changed agent installs for",
  "tool_connection.install_access_extended": "extended agent access for",
  "tool_connection.grant_audience_replaced": "changed human access for",
  "tool_connection.grant_added": "added credentials to",
  "tool_connection.grant_revoked": "revoked credentials from",
  "tool_connection.google_access_ended": "confirmed Google access ended for",
  "tool_connection.google_access_not_ended": "stopped trying to end Google access for",
  "tool_connection.grant_delegated": "delegated credentials for",
  "tool_connection.grant_delegation_revoked": "revoked credential delegation for",
  "tool_connection.content_deletion_requested": "asked to delete stored content from",
  "tool_connection.content_deletion_started": "started deleting stored content from",
  "tool_connection.content_deleted": "deleted stored content from",
  "issue.connection_content_deleted": "deleted connected app content from",
  "issue.connection_content_deletion_incomplete": "partly deleted connected app content from",
};

const ISSUE_ACTIVITY_LABELS: Record<string, string> = {
  "issue.created": "created the issue",
  "issue.updated": "updated the issue",
  "issue.checked_out": "checked out the issue",
  "issue.released": "released the issue",
  "issue.comment_added": "added a comment",
  "issue.comment_cancelled": "cancelled a queued comment",
  "issue.queued_comment_edited": "edited a queued comment",
  "issue.queued_comments_reordered": "reordered queued comments",
  "issue.queued_comment_discarded": "discarded a queued comment",
  "issue.comment_deleted": "deleted a comment",
  "issue.feedback_vote_saved": "saved feedback on an AI output",
  "issue.attachment_added": "added an attachment",
  "issue.attachment_removed": "removed an attachment",
  "issue.document_created": "created a document",
  "issue.document_updated": "updated a document",
  "issue.document_locked": "locked a document",
  "issue.document_unlocked": "unlocked a document",
  "issue.document_deleted": "deleted a document",
  "issue.monitor_scheduled": "scheduled a monitor",
  "issue.monitor_triggered": "triggered a monitor",
  "issue.monitor_cleared": "cleared a monitor",
  "issue.monitor_skipped": "skipped a monitor",
  "issue.monitor_exhausted": "exhausted a monitor",
  "issue.monitor_recovery_wake_queued": "queued a monitor recovery wake",
  "issue.monitor_recovery_issue_created": "created a monitor recovery issue",
  "issue.monitor_escalated_to_board": "requested user input on a monitor",
  "issue.deleted": "deleted the issue",
  "issue.successful_run_handoff_required": "Run finished without a clear next step",
  "issue.successful_run_handoff_resolved": "Next step chosen",
  "issue.successful_run_handoff_escalated": "Run finished without a next step - recovery escalated",
  "issue.cross_issue_influence_cap_rejected": "hit the per-run cross-task write cap",
  "issue.cross_issue_influence_observed": "made a cross-task write",
  "issue.attribution_spoof_rejected": "tried to choose its own responsible user",
  "issue.recovery_action_opened": "Opened a source-scoped recovery action",
  "issue.workspace_recovered": "Saved work recovered.",
  "issue.retry_continued_from_saved_work": "Retry continued from saved work.",
  "issue.workspace_recovery_requested": "Requested workspace recovery",
  "issue.previous_run_files_waiting": "Still working to save the previous run's unsaved files. New runs start once they are saved. Paperclip keeps trying on its own.",
  "issue.previous_run_files_lost": "Could not save the previous run's unsaved files because they were already gone. This task continues from its last save.",
  "issue.recovery_action_resolved": "Resolved the recovery action",
  "issue.recovery_action_escalated": "Escalated the recovery action",
  "issue.accepted_plan_decomposition_updated": "updated the accepted-plan decomposition",
  "agent.created": "created an agent",
  "agent.updated": "updated the agent",
  "agent.paused": "paused the agent",
  "agent.resumed": "resumed the agent",
  "agent.error_cleared": "cleared the agent error",
  "agent.terminated": "terminated the agent",
  "heartbeat.invoked": "invoked a heartbeat",
  "heartbeat.cancelled": "cancelled a heartbeat",
  "heartbeat.output_stale_source_resolved": "System folded a stale run",
  "heartbeat.output_stale_recovery_recursion_refused": "Refused recovery-on-recovery escalation",
  "approval.created": "requested approval",
  "approval.approved": "approved",
  "approval.rejected": "rejected",
  "issue.thread_interaction_created": "asked for a decision",
  "issue.thread_interaction_accepted": "accepted the request",
  "issue.thread_interaction_rejected": "rejected the request",
  "issue.thread_interaction_answered": "answered the request",
  "issue.thread_interaction_withdrawn": "withdrew the request",
  "issue.thread_interaction_cancelled": "cancelled the request",
  "issue.thread_interaction_skipped": "skipped the request",
  "issue.thread_interaction_dismissed": "deferred the request",
  "issue.thread_interaction_expired": "expired the request",
  "issue.thread_interaction_item_verdicts_submitted": "submitted verdicts on the request",
  "issue.thread_interaction_decision_submitted": "submitted a decision on the interactive review",
  "issue.stalled_review_decided": "recorded a review verdict",
  "issue.connection_content_deleted": "deleted connected app content",
  "issue.connection_content_deletion_incomplete": "partly deleted connected app content; some is still in use",
};

const ENTITY_LABELS: Record<string, string> = {
  company: "the organization",
  agent: "an agent",
  goal: "a goal",
  project: "a project",
  routine: "a routine",
  heartbeat_run: "a run",
  approval: "an approval",
  tool_connection: "the connection",
  tool_application: "the app",
  user_preference: "user preferences",
  environment_lease: "an environment lease",
  cost_event: "a cost event",
  provider_trace: "a provider trace",
  execution_workspace: "an execution workspace",
  issue: "a task",
  secret: "a secret",
  adapter_auth_session: "an adapter auth session",
};

function readText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function googleProviderAccessResult(details: ActivityDetails): string | null {
  const access = asRecord(details?.providerAccess);
  return access?.provider === "google" ? readText(access.result) : null;
}

function formatToolLabel(details: ActivityDetails): string {
  const name = readText(details?.upstreamToolName)
    ?? readText(details?.tool)?.replace(/^(?:mcp|app)\.[^:]*:|^(?:mcp|app)\.[a-z0-9-]*-[0-9a-f]{8}\./, "").replace(/-[0-9a-f]{16}$/, "");
  const title = readText(details?.toolTitle);
  if (!name) return title ?? localize("activityFormat.toolGateway.appAction", "an app action");
  return googleWorkspaceToolTitle(name, title) ?? name.replace(/[._-]+/g, " ");
}

const ENTITY_LABEL_KEYS: Record<string, string> = {
  company: "activityFormat.entity.company",
  agent: "activityFormat.entity.agent",
  goal: "activityFormat.entity.goal",
  project: "activityFormat.entity.project",
  routine: "activityFormat.entity.routine",
  heartbeat_run: "activityFormat.entity.heartbeatRun",
  approval: "activityFormat.entity.approval",
  tool_connection: "activityFormat.entity.toolConnection",
  tool_application: "activityFormat.entity.toolApplication",
  user_preference: "activityFormat.entity.userPreference",
  environment_lease: "activityFormat.entity.environmentLease",
  cost_event: "activityFormat.entity.costEvent",
  provider_trace: "activityFormat.entity.providerTrace",
  execution_workspace: "activityFormat.entity.executionWorkspace",
  issue: "activityFormat.entity.issue",
  secret: "activityFormat.entity.secret",
  adapter_auth_session: "activityFormat.entity.adapterAuthSession",
};

export function formatActivityEntityLabel(entityType: string, details?: Record<string, unknown> | null): string {
  const name = readText(details?.name);
  if (entityType === "tool_application" && name) return name;
  if (entityType === "tool_connection" && googleProviderAccessResult(details)) {
    return localize("activityFormat.entity.googleWorkspaceConnection", "the Google Workspace connection");
  }
  const label = ENTITY_LABELS[entityType];
  if (!label) return entityType.replace(/[._]+/g, " ");
  const key = ENTITY_LABEL_KEYS[entityType];
  return key ? localize(key, label) : label;
}

export function formatActivityOutcome(action: string, details?: Record<string, unknown> | null): string | null {
  if (action === "tool_application.archived" && details?.reason === "last_connection_removed") {
    return localize("activityFormat.outcome.lastConnectionRemoved", "Its last connection was removed.");
  }
  return null;
}

/**
 * `issue.stalled_review_decided` carries the verb the actor chose, so the line
 * names the verdict ("approved the review") rather than the generic action.
 * Mirrors `StalledReviewDecisionAction` in shared.
 */
const STALLED_REVIEW_DECISION_LABELS: Record<string, LocalizedActivityLabel> = {
  approve: { key: "activityFormat.stalledReview.approved", defaultValue: "approved the review" },
  request_changes: { key: "activityFormat.stalledReview.requestedChanges", defaultValue: "requested changes on the review" },
  send_back: { key: "activityFormat.stalledReview.sentBack", defaultValue: "sent the review back to work" },
};

function formatLocalizedActivityLabel(label: LocalizedActivityLabel): string {
  return localize(label.key, label.defaultValue);
}

/**
 * `issue.thread_interaction_accepted` / `_rejected` fire for *every* interaction
 * kind, not only for a review. A task suggestion or a question is accepted, not
 * approved, so the kind on the event picks the verb. Kinds absent from a map
 * keep the neutral "accepted the request" wording from the tables above, which
 * is also the fallback for an event that carries no kind.
 */
const INTERACTION_ACCEPTED_LABELS: Record<string, LocalizedActivityLabel> = {
  request_confirmation: { key: "activityFormat.interaction.approvedRequest", defaultValue: "approved the request" },
  request_checkbox_confirmation: { key: "activityFormat.interaction.approvedRequest", defaultValue: "approved the request" },
  suggest_tasks: { key: "activityFormat.interaction.acceptedTaskSuggestions", defaultValue: "accepted the task suggestions" },
  ask_user_questions: { key: "activityFormat.interaction.acceptedAnswers", defaultValue: "accepted the answers" },
};

const INTERACTION_REJECTED_LABELS: Record<string, LocalizedActivityLabel> = {
  request_confirmation: { key: "activityFormat.interaction.rejectedRequest", defaultValue: "rejected the request" },
  request_checkbox_confirmation: { key: "activityFormat.interaction.rejectedRequest", defaultValue: "rejected the request" },
  suggest_tasks: { key: "activityFormat.interaction.declinedTaskSuggestions", defaultValue: "declined the task suggestions" },
  ask_user_questions: { key: "activityFormat.interaction.declinedQuestions", defaultValue: "declined the questions" },
};

const STATUS_TRANSLATION_KEYS: Record<string, string> = {
  backlog: "status.backlog",
  todo: "status.todo",
  in_progress: "status.inProgress",
  in_review: "status.inReview",
  blocked: "status.blocked",
  done: "status.done",
  cancelled: "status.cancelled",
  idle: "status.idle",
};

const PRIORITY_TRANSLATION_KEYS: Record<string, string> = {
  low: "priority.low",
  medium: "priority.medium",
  high: "priority.high",
  critical: "priority.critical",
};

/**
 * Kind-aware wording for an interaction outcome, or `null` when the tables
 * above already say it well enough.
 */
function formatInteractionOutcomeLabel(action: string, details: ActivityDetails): string | null {
  const table = action === "issue.thread_interaction_accepted"
    ? INTERACTION_ACCEPTED_LABELS
    : action === "issue.thread_interaction_rejected"
      ? INTERACTION_REJECTED_LABELS
      : null;
  if (!table) return null;
  const kind = typeof details?.interactionKind === "string" ? details.interactionKind : null;
  const label = kind ? table[kind] : null;
  return label ? formatLocalizedActivityLabel(label) : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function humanizeValue(value: unknown): string {
  if (typeof value !== "string") return String(value ?? "none");
  return value.replace(/_/g, " ");
}

function formatEnumValue(value: unknown, translationKeys: Record<string, string>): string {
  const fallback = humanizeValue(value);
  if (typeof value !== "string") return fallback;
  const key = translationKeys[value];
  if (!key) return fallback;
  return localize(key, fallback);
}

function formatStatusValue(value: unknown): string {
  return formatEnumValue(value, STATUS_TRANSLATION_KEYS);
}

function formatPriorityValue(value: unknown): string {
  return formatEnumValue(value, PRIORITY_TRANSLATION_KEYS);
}

function formatActionOn(label: string): string {
  return localize("activityFormat.actionOn", `${label} on`, { action: label });
}

function formatIssueActivityLabel(action: string): string | null {
  const defaultValue = ISSUE_ACTIVITY_LABELS[action];
  if (!defaultValue) return null;
  return localize(`activityFormat.action.${action}`, defaultValue);
}

function formatReviewPolicyLabel(value: unknown): string {
  const fallback = formatReviewPolicyValue(value);
  const key = typeof value === "string"
    ? `activityFormat.reviewPolicy.${value}`
    : "activityFormat.reviewPolicy.anyone";
  return localize(key, fallback);
}

function formatActivityPartList(parts: string[]): string {
  return parts.join(getCurrentLocale() === "zh-CN" ? "、" : ", ");
}

function isActivityParticipant(value: unknown): value is ActivityParticipant {
  const record = asRecord(value);
  if (!record) return false;
  return record.type === "agent" || record.type === "user";
}

function isActivityIssueReference(value: unknown): value is ActivityIssueReference {
  return asRecord(value) !== null;
}

function readParticipants(details: ActivityDetails, key: string): ActivityParticipant[] {
  const value = details?.[key];
  if (!Array.isArray(value)) return [];
  return value.filter(isActivityParticipant);
}

function readIssueReferences(details: ActivityDetails, key: string): ActivityIssueReference[] {
  const value = details?.[key];
  if (!Array.isArray(value)) return [];
  return value.filter(isActivityIssueReference);
}

function formatUserLabel(userId: string | null | undefined, options: ActivityFormatOptions = {}): string {
  if (!userId) return localize("activityFormat.user", "User");
  if (userId === "local-board") return options.userProfileMap?.get(userId)?.label ?? localize("Local user", "Local user");
  if (options.currentUserId && userId === options.currentUserId) return localize("activityFormat.you", "You");
  const profile = options.userProfileMap?.get(userId);
  if (profile) return profile.label;
  return formatUserDisplayLabel(userId);
}

function formatUserDisplayLabel(userId: string): string {
  return localize("activityFormat.userLabel", `user ${userId.slice(0, 5)}`, { id: userId.slice(0, 5) });
}

function formatParticipantLabel(participant: ActivityParticipant, options: ActivityFormatOptions): string {
  if (participant.type === "agent") {
    const agentId = participant.agentId ?? "";
    return options.agentMap?.get(agentId)?.name ?? localize("activityFormat.agent", "agent");
  }
  return formatUserLabel(participant.userId, options);
}

function formatIssueReferenceLabel(reference: ActivityIssueReference): string {
  if (reference.identifier) return reference.identifier;
  if (reference.title) return reference.title;
  if (reference.id) return reference.id.slice(0, 8);
  return localize("activityFormat.task", "task");
}

function formatChangedEntityLabel(
  singularKey: string,
  pluralKey: string,
  labels: string[],
): string {
  const singular = localize(singularKey, singularKey.replace("activityFormat.", ""));
  const plural = localize(pluralKey, pluralKey.replace("activityFormat.", ""));
  if (labels.length <= 0) return plural;
  if (labels.length === 1) return localize("activityFormat.namedEntity", `${singular} ${labels[0]}`, { entity: singular, label: labels[0] });
  return localize("activityFormat.countedEntity", `${labels.length} ${plural}`, { count: labels.length, entity: plural });
}

function readNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return null;
}

function readStringArrayLength(value: unknown): number {
  if (!Array.isArray(value)) return 0;
  return value.filter((entry) => typeof entry === "string" && entry.length > 0).length;
}

function formatAcceptedPlanDecompositionDetail(details: ActivityDetails): string | null {
  if (!details) return null;
  const status = typeof details.status === "string" ? details.status : null;
  const requested = readNumber(details.requestedChildCount);
  const totalChildren = readStringArrayLength(details.childIssueIds);
  const newlyCreated = readStringArrayLength(details.newlyCreatedChildIssueIds);
  const reused = Math.max(0, totalChildren - newlyCreated);
  const parts: string[] = [];
  if (newlyCreated > 0) parts.push(localize("activityFormat.decomposition.created", `created ${newlyCreated} new`, { count: newlyCreated }));
  if (reused > 0) parts.push(localize("activityFormat.decomposition.reused", `reused ${reused} existing`, { count: reused }));
  if (parts.length === 0 && requested !== null) parts.push(localize("activityFormat.decomposition.requested", `${requested} requested`, { count: requested }));
  const summary = parts.length > 0 ? formatActivityPartList(parts) : null;
  if (status === "completed" && summary) return localize("activityFormat.decomposition.completedWithSummary", `decomposition completed (${summary})`, { summary });
  if (status === "completed") return localize("activityFormat.decomposition.completed", "decomposition completed");
  if (status === "in_flight" && summary) return localize("activityFormat.decomposition.inFlightWithSummary", `decomposition in flight (${summary})`, { summary });
  return summary;
}

function formatIssueUpdatedVerb(details: ActivityDetails): string | null {
  if (!details) return null;
  const previous = asRecord(details._previous) ?? {};
  if (details.status !== undefined) {
    const from = previous.status;
    const to = formatStatusValue(details.status === "in_review" && details.externalConversationState === "waiting" ? "idle" : details.status);
    return from
      ? localize("activityFormat.changedStatusFromOn", `changed status from ${humanizeValue(from)} to ${to} on`, { from: formatStatusValue(from), to })
      : localize("activityFormat.changedStatusToOn", `changed status to ${to} on`, { status: to });
  }
  if (details.priority !== undefined) {
    const from = previous.priority;
    return from
      ? localize("activityFormat.changedPriorityFromOn", `changed priority from ${humanizeValue(from)} to ${humanizeValue(details.priority)} on`, { from: formatPriorityValue(from), to: formatPriorityValue(details.priority) })
      : localize("activityFormat.changedPriorityToOn", `changed priority to ${humanizeValue(details.priority)} on`, { priority: formatPriorityValue(details.priority) });
  }
  return null;
}

function formatAssigneeName(details: ActivityDetails, options: ActivityFormatOptions): string | null {
  if (!details) return null;
  const agentId = details.assigneeAgentId;
  const userId = details.assigneeUserId;
  if (typeof agentId === "string" && agentId) {
    return options.agentMap?.get(agentId)?.name ?? localize("activityFormat.agent", "agent");
  }
  if (typeof userId === "string" && userId) {
    return formatUserLabel(userId, options);
  }
  return null;
}

function formatIssueUpdatedAction(details: ActivityDetails, options: ActivityFormatOptions = {}): string | null {
  if (!details) return null;
  const previous = asRecord(details._previous) ?? {};
  const parts: string[] = [];

  if (details.status !== undefined) {
    const from = previous.status;
    const to = formatStatusValue(details.status === "in_review" && details.externalConversationState === "waiting" ? "idle" : details.status);
    parts.push(
      from
        ? localize("activityFormat.changedStatusFrom", `changed the status from ${humanizeValue(from)} to ${to}`, { from: formatStatusValue(from), to })
        : localize("activityFormat.changedStatusTo", `changed the status to ${to}`, { status: to }),
    );
  }
  if (details.priority !== undefined) {
    const from = previous.priority;
    parts.push(
      from
        ? localize("activityFormat.changedPriorityFrom", `changed the priority from ${humanizeValue(from)} to ${humanizeValue(details.priority)}`, { from: formatPriorityValue(from), to: formatPriorityValue(details.priority) })
        : localize("activityFormat.changedPriorityTo", `changed the priority to ${humanizeValue(details.priority)}`, { priority: formatPriorityValue(details.priority) }),
    );
  }
  if (details.assigneeAgentId !== undefined || details.assigneeUserId !== undefined) {
    const assigneeName = formatAssigneeName(details, options);
    parts.push(assigneeName
      ? localize("activityFormat.assigneeSet", `made ${assigneeName} responsible for the task`, { assignee: assigneeName })
      : localize("activityFormat.assigneeCleared", "cleared the responsible"));
  }
  if (details.reviewPolicy !== undefined) {
    // `null` is the default ("anyone can approve"), so it must not read as
    // "changed the review policy to none" (PAP-16506).
    const policy = formatReviewPolicyLabel(details.reviewPolicy);
    parts.push(localize("activityFormat.reviewPolicyChanged", `changed who can approve to ${formatReviewPolicyValue(details.reviewPolicy)}`, { policy }));
  }
  if (details.title !== undefined) parts.push(localize("activityFormat.titleUpdated", "updated the title"));
  if (details.description !== undefined) parts.push(localize("activityFormat.descriptionUpdated", "updated the description"));

  return parts.length > 0 ? formatActivityPartList(parts) : null;
}

function formatStructuredIssueChange(input: {
  action: string;
  details: ActivityDetails;
  options: ActivityFormatOptions;
  forIssueDetail: boolean;
}): string | null {
  const details = input.details;
  if (!details) return null;

  if (input.action === "issue.blockers_updated") {
    const added = readIssueReferences(details, "addedBlockedByIssues").map(formatIssueReferenceLabel);
    const removed = readIssueReferences(details, "removedBlockedByIssues").map(formatIssueReferenceLabel);
    if (added.length > 0 && removed.length === 0) {
      const changed = formatChangedEntityLabel("activityFormat.blocker", "activityFormat.blockers", added);
      return input.forIssueDetail
        ? localize("activityFormat.added", `added ${changed}`, { changed })
        : localize("activityFormat.addedTo", `added ${changed} to`, { changed });
    }
    if (removed.length > 0 && added.length === 0) {
      const changed = formatChangedEntityLabel("activityFormat.blocker", "activityFormat.blockers", removed);
      return input.forIssueDetail
        ? localize("activityFormat.removed", `removed ${changed}`, { changed })
        : localize("activityFormat.removedFrom", `removed ${changed} from`, { changed });
    }
    const label = localize("activityFormat.blockers", "blockers");
    return input.forIssueDetail
      ? localize("activityFormat.updatedLabel", `updated ${label}`, { label })
      : localize("activityFormat.updatedOn", `updated ${label} on`, { label });
  }

  if (input.action === "issue.reviewers_updated" || input.action === "issue.approvers_updated") {
    const added = readParticipants(details, "addedParticipants").map((participant) => formatParticipantLabel(participant, input.options));
    const removed = readParticipants(details, "removedParticipants").map((participant) => formatParticipantLabel(participant, input.options));
    const singular = input.action === "issue.reviewers_updated" ? "activityFormat.reviewer" : "activityFormat.approver";
    const plural = input.action === "issue.reviewers_updated" ? "activityFormat.reviewers" : "activityFormat.approvers";
    if (added.length > 0 && removed.length === 0) {
      const changed = formatChangedEntityLabel(singular, plural, added);
      return input.forIssueDetail
        ? localize("activityFormat.added", `added ${changed}`, { changed })
        : localize("activityFormat.addedTo", `added ${changed} to`, { changed });
    }
    if (removed.length > 0 && added.length === 0) {
      const changed = formatChangedEntityLabel(singular, plural, removed);
      return input.forIssueDetail
        ? localize("activityFormat.removed", `removed ${changed}`, { changed })
        : localize("activityFormat.removedFrom", `removed ${changed} from`, { changed });
    }
    const label = localize(plural, plural.replace("activityFormat.", ""));
    return input.forIssueDetail
      ? localize("activityFormat.updatedLabel", `updated ${label}`, { label })
      : localize("activityFormat.updatedOn", `updated ${label} on`, { label });
  }

  return null;
}

export function formatActivityVerb(
  action: string,
  details?: Record<string, unknown> | null,
  options: ActivityFormatOptions = {},
): string {
  if (action.startsWith("tool_gateway.")) {
    const tool = formatToolLabel(details);
    const isTest = details?.source === "test";
    if (action === "tool_gateway.call_completed") return localize(
      isTest ? "activityFormat.toolGateway.testedOn" : "activityFormat.toolGateway.usedOn",
      `${isTest ? "tested" : "used"} ${tool} on`,
      { tool },
    );
    if (action === "tool_gateway.call_allowed") return localize(
      isTest ? "activityFormat.toolGateway.testStartedOn" : "activityFormat.toolGateway.allowedToUseOn",
      `${isTest ? "started a test of" : "was allowed to use"} ${tool} on`,
      { tool },
    );
    if (action === "tool_gateway.call_denied") return localize("activityFormat.toolGateway.blockedUsingOn", `was blocked from using ${tool} on`, { tool });
    if (action === "tool_gateway.approval_requested") return localize("activityFormat.toolGateway.askedToUseOn", `asked to use ${tool} on`, { tool });
    if (action === "tool_gateway.call_failed") return localize(
      isTest ? "activityFormat.toolGateway.testFailedOn" : "activityFormat.toolGateway.failedUsingOn",
      `could not ${isTest ? "test" : "use"} ${tool} on`,
      { tool },
    );
    if (action === "tool_gateway.call_deferred") return localize(
      isTest ? "activityFormat.toolGateway.testDeferredOn" : "activityFormat.toolGateway.deferredUsingOn",
      `could not finish ${isTest ? "testing" : "using"} ${tool} on`,
      { tool },
    );
    if (action === "tool_gateway.session_created") return localize("activityFormat.toolGateway.openedSessionFor", "opened an app session for");
    if (action === "tool_gateway.session_rejected") return localize("activityFormat.toolGateway.blockedSessionFor", "was blocked from opening an app session for");
    if (action === "tool_gateway.discovery") return localize("activityFormat.toolGateway.discoveredActionsFor", "discovered app actions for");
  }

  if (action === "issue.updated") {
    const issueUpdatedVerb = formatIssueUpdatedVerb(details);
    if (issueUpdatedVerb) return issueUpdatedVerb;
  }

  if (action === "issue.stalled_review_decided") {
    const decision = typeof details?.action === "string" ? details.action : null;
    const label = decision ? STALLED_REVIEW_DECISION_LABELS[decision] : null;
    if (label) return formatActionOn(formatLocalizedActivityLabel(label));
  }

  const outcomeLabel = formatInteractionOutcomeLabel(action, details);
  if (outcomeLabel) return formatActionOn(outcomeLabel);

  const structuredChange = formatStructuredIssueChange({
    action,
    details,
    options,
    forIssueDetail: false,
  });
  if (structuredChange) return structuredChange;

  const knownVerb = ACTIVITY_ROW_VERBS[action];
  if (knownVerb) return localize(`activityFormat.row.${action}`, knownVerb);
  if (action.startsWith("plugin.")) return localize("activityFormat.row.plugin.action", action.replace(/[._]/g, " "));

  return localize(`activityFormat.row.${action}`, action.replace(/[._]/g, " "));
}

export function formatIssueActivityAction(
  action: string,
  details?: Record<string, unknown> | null,
  options: ActivityFormatOptions = {},
): string {
  if (action === "issue.updated") {
    const issueUpdatedAction = formatIssueUpdatedAction(details, options);
    if (issueUpdatedAction) return issueUpdatedAction;
  }

  const structuredChange = formatStructuredIssueChange({
    action,
    details,
    options,
    forIssueDetail: true,
  });
  if (structuredChange) return structuredChange;

  if (action === "issue.accepted_plan_decomposition_updated") {
    const detail = formatAcceptedPlanDecompositionDetail(details);
    if (detail) return detail;
  }

  if (action === "issue.stalled_review_decided") {
    const decision = typeof details?.action === "string" ? details.action : null;
    const label = decision ? STALLED_REVIEW_DECISION_LABELS[decision] : null;
    if (label) return formatLocalizedActivityLabel(label);
  }

  const outcomeLabel = formatInteractionOutcomeLabel(action, details);
  if (outcomeLabel) return outcomeLabel;

  if (action.startsWith("issue.monitor_") && details) {
    const serviceName = typeof details.serviceName === "string" && details.serviceName.trim()
      ? details.serviceName.trim()
      : null;
    const base = formatIssueActivityLabel(action) ?? action.replace(/[._]/g, " ");
    return serviceName
      ? localize("activityFormat.monitorForService", `${base} for ${serviceName}`, { base, serviceName })
      : base;
  }

  if (
    (
      action === "issue.document_created" ||
      action === "issue.document_updated" ||
      action === "issue.document_locked" ||
      action === "issue.document_unlocked" ||
      action === "issue.document_deleted"
    ) &&
    details
  ) {
    const key = typeof details.key === "string" ? details.key : "document";
    const title = typeof details.title === "string" && details.title ? ` (${details.title})` : "";
    const actionLabel = formatIssueActivityLabel(action) ?? action;
    return `${localize("activityFormat.documentAction", `${actionLabel} ${key}`, { action: actionLabel, key })}${title}`;
  }

  return formatIssueActivityLabel(action) ?? action.replace(/[._]/g, " ");
}
