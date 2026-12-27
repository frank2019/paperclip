import { translateInstant } from "@/i18n";
import { localizeSystemNoticeTitle } from "./system-notice-humanizer";
import type {
  IssueCommentMetadata,
  IssueCommentMetadataRow,
  IssueCommentPresentation,
} from "@paperclipai/shared";
import type {
  SystemNoticeMetadataRow,
  SystemNoticeMetadataSection,
  SystemNoticeProps,
  SystemNoticeTone,
} from "../components/SystemNotice";

const TONE_LABEL_KEY: Record<SystemNoticeTone, string> = {
  neutral: "systemNotice.notice",
  info: "systemNotice.notice",
  success: "systemNotice.notice",
  warning: "systemNotice.warning",
  danger: "systemNotice.alert",
};

const HANDOFF_LABEL_KEYS: Record<string, string> = {
  "Recovery owner": "systemNotice.successfulRunHandoff.recoveryOwner",
  "Recovery issue": "systemNotice.successfulRunHandoff.recoveryIssue",
  "Source issue": "systemNotice.successfulRunHandoff.sourceIssue",
  "Source assignee": "systemNotice.successfulRunHandoff.sourceAssignee",
  "Source run": "systemNotice.successfulRunHandoff.sourceRun",
  "Successful run": "systemNotice.successfulRunHandoff.successfulRun",
  "Run status": "systemNotice.successfulRunHandoff.runStatus",
  "Normalized cause": "systemNotice.successfulRunHandoff.normalizedCause",
  "Detected progress": "systemNotice.successfulRunHandoff.detectedProgress",
  "Automatic retry": "systemNotice.successfulRunHandoff.automaticRetry",
  "Suggested action": "systemNotice.successfulRunHandoff.suggestedAction",
  "Missing disposition": "systemNotice.successfulRunHandoff.missingDisposition",
  "Valid dispositions": "systemNotice.successfulRunHandoff.validDispositions",
  "Assignee": "systemNotice.successfulRunHandoff.assignee",
  "Latest handoff run status": "systemNotice.successfulRunHandoff.latestHandoffRunStatus",
  "Latest issue status": "systemNotice.successfulRunHandoff.latestIssueStatus",
  "Corrective handoff run": "systemNotice.successfulRunHandoff.correctiveHandoffRun",
  "Completed run": "systemNotice.metadata.completedRun",
  "Recovery run": "systemNotice.metadata.recoveryRun",
  "Status before": "systemNotice.metadata.statusBefore",
  "Cause code": "systemNotice.metadata.causeCode",
  "Next step": "systemNotice.metadata.nextStep",
  "Run context": "systemNotice.metadata.runContext",
  "Notes": "systemNotice.metadata.notes",
  "Owner": "systemNotice.metadata.owner",
  "Reason": "systemNotice.metadata.reason",
  "Cause": "systemNotice.metadata.cause",
};

const HANDOFF_SECTION_KEYS: Record<string, string> = {
  "Required action": "systemNotice.successfulRunHandoff.requiredAction",
  "Run evidence": "systemNotice.successfulRunHandoff.runEvidence",
};

const HANDOFF_VALUE_KEYS: Record<string, string> = {
  clear_next_step: "systemNotice.successfulRunHandoff.value.clearNextStep",
  "one corrective handoff wake queued": "systemNotice.successfulRunHandoff.value.correctiveHandoffQueued",
  successful_run_missing_state: "systemNotice.successfulRunHandoff.value.successfulRunMissingState",
  "done, cancelled, in_review with an owner, blocked with blockers, delegated follow-up, or explicit continuation":
    "systemNotice.successfulRunHandoff.value.validDispositions",
};

function localizeMetadataLabel(label: string): string {
  const key = HANDOFF_LABEL_KEYS[label];
  if (key) return translateInstant(key, { defaultValue: label });
  return translateInstant(label, { defaultValue: label });
}

function localizeMetadataSectionTitle(title: string): string {
  const key = HANDOFF_SECTION_KEYS[title];
  if (key) return translateInstant(key, { defaultValue: title });
  return translateInstant(title, { defaultValue: title });
}

function localizeMetadataValue(value: string): string {
  const key = HANDOFF_VALUE_KEYS[value];
  if (key) return translateInstant(key, { defaultValue: value });
  return translateInstant(value, { defaultValue: value });
}

function metadataRowText(row: { label?: string | null }, fallback: string) {
  const label = row.label?.trim();
  return localizeMetadataLabel(label && label.length > 0 ? label : fallback);
}

function mapMetadataRow(
  row: IssueCommentMetadataRow,
  ctx: { runAgentId?: string | null },
): SystemNoticeMetadataRow | null {
  switch (row.type) {
    case "text":
      return { kind: "text", label: metadataRowText(row, "Detail"), value: localizeMetadataValue(row.text) };
    case "code":
      return { kind: "code", label: metadataRowText(row, "Code"), value: row.code };
    case "key_value":
      return { kind: "text", label: localizeMetadataLabel(row.label), value: localizeMetadataValue(row.value) };
    case "issue_link": {
      const identifier = row.identifier ?? null;
      if (!identifier) {
        return { kind: "text", label: metadataRowText(row, "Task"), value: row.title ?? "unknown" };
      }
      return {
        kind: "issue",
        label: metadataRowText(row, "Task"),
        identifier,
        href: `/issues/${identifier}`,
        title: row.title ?? undefined,
      };
    }
    case "agent_link": {
      const name = row.name?.trim() || row.agentId.slice(0, 8);
      return {
        kind: "agent",
        label: metadataRowText(row, "Agent"),
        name,
        href: `/agents/${row.agentId}`,
      };
    }
    case "run_link": {
      const runAgentId = row.agentId ?? ctx.runAgentId ?? null;
      const href = runAgentId ? `/agents/${runAgentId}/runs/${row.runId}` : undefined;
      return {
        kind: "run",
        label: metadataRowText(row, "Run"),
        runId: row.runId,
        href,
        status: row.title ?? undefined,
      };
    }
    default:
      return null;
  }
}

export function mapCommentMetadataToSystemNoticeSections(
  metadata: IssueCommentMetadata | null | undefined,
  ctx: { runAgentId?: string | null } = {},
): SystemNoticeMetadataSection[] {
  if (!metadata || !Array.isArray(metadata.sections)) return [];
  return metadata.sections
    .map((section) => {
      const rows = section.rows
        .map((row) => mapMetadataRow(row, ctx))
        .filter((r): r is SystemNoticeMetadataRow => r !== null);
      if (rows.length === 0) return null;
      const out: SystemNoticeMetadataSection = { rows };
      if (section.title) out.title = localizeMetadataSectionTitle(section.title);
      return out;
    })
    .filter((s): s is SystemNoticeMetadataSection => s !== null);
}

export function systemNoticeLabelForTone(
  tone: SystemNoticeTone,
  presentationTitle?: string | null,
): string {
  const trimmed = presentationTitle?.trim();
  if (trimmed && trimmed.length > 0) return localizeSystemNoticeTitle(trimmed);
  return translateInstant(TONE_LABEL_KEY[tone]);
}

export function buildSystemNoticeProps(input: {
  presentation: IssueCommentPresentation | null;
  metadata: IssueCommentMetadata | null;
  body: import("react").ReactNode;
  timestamp?: string;
  source?: SystemNoticeProps["source"];
  runAgentId?: string | null;
}): SystemNoticeProps {
  const tone: SystemNoticeTone = input.presentation?.tone ?? "neutral";
  const label = systemNoticeLabelForTone(tone, input.presentation?.title);
  const detailsDefaultOpen = Boolean(input.presentation?.detailsDefaultOpen);
  const sections = mapCommentMetadataToSystemNoticeSections(input.metadata, {
    runAgentId: input.runAgentId ?? null,
  });
  return {
    tone,
    label,
    body: input.body,
    metadata: sections.length > 0 ? sections : undefined,
    detailsDefaultOpen,
    timestamp: input.timestamp,
    source: input.source,
  };
}
