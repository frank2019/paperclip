import type { IssueCommentPresentation } from "@paperclipai/shared";
import { translateInstant } from "@/i18n";
import type { SystemNoticeTone } from "../components/SystemNotice";

/**
 * Pure classifier for system comments in the chat shell (PAP-443 / PAP-442
 * Phase 1): derive a short plain-English one-liner + tone for the collapsed
 * row. Server-authored presentation hints win when present; otherwise the
 * known recovery families are pattern-matched from the comment body. Nothing
 * here suppresses data — the full body stays available behind the expand.
 */
export interface HumanizedSystemNotice {
  title: string;
  tone: SystemNoticeTone;
  /** Optional muted trailing snippet for the generic fallback row. */
  detail?: string;
}

const DETAIL_MAX_CHARS = 80;

const SYSTEM_NOTICE_TITLE_PATTERNS: Array<{
  pattern: RegExp;
  key: string;
  params: (match: RegExpExecArray) => Record<string, string>;
}> = [
  {
    pattern: /^(.*) setup needs attention$/,
    key: "systemNotice.title.agentSetupNeedsAttention",
    params: (match) => ({ agentName: match[1] }),
  },
  {
    pattern: /^Workspace ready · (.*)$/,
    key: "systemNotice.title.workspaceReady",
    params: (match) => ({ workspaceLabel: match[1] }),
  },
  {
    pattern: /^Using (.*)$/,
    key: "systemNotice.title.usingModel",
    params: (match) => ({ model: match[1] }),
  },
  {
    pattern: /^Choose GitHub access for (.*)$/,
    key: "systemNotice.title.chooseGitHubAccessFor",
    params: (match) => ({ projectName: match[1] }),
  },
];

export function localizeSystemNoticeTitle(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return title;
  for (const entry of SYSTEM_NOTICE_TITLE_PATTERNS) {
    const match = entry.pattern.exec(trimmed);
    if (match) {
      return translateInstant(entry.key, { ...entry.params(match), defaultValue: title });
    }
  }
  return translateInstant(trimmed, { defaultValue: title });
}

/** Failure code the recovery comments embed as "Latest retry failure: `code`". */
function retryFailureCode(body: string): string | null {
  const match = body.match(/Latest retry failure: `([^`]+)`/);
  return match ? match[1] : null;
}

/** Owner display name from a "Recovery owner: [Name](/…/agents/…)" markdown link. */
function recoveryOwnerName(body: string): string | null {
  const match = body.match(/Recovery owner: \[([^\]]+)\]\(/);
  const name = match?.[1]?.trim();
  return name && name.length > 0 ? name : null;
}

function firstSentence(body: string): string | undefined {
  const firstLine = body
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  if (!firstLine) return undefined;
  const sentenceEnd = firstLine.search(/[.!?](\s|$)/);
  const sentence = sentenceEnd >= 0 ? firstLine.slice(0, sentenceEnd + 1) : firstLine;
  if (sentence.length <= DETAIL_MAX_CHARS) return sentence;
  return `${sentence.slice(0, DETAIL_MAX_CHARS - 1).trimEnd()}…`;
}

export function humanizeSystemNotice(input: {
  body: string;
  presentation?: IssueCommentPresentation | null;
}): HumanizedSystemNotice {
  const presentationTitle = input.presentation?.title?.trim();
  const presentationTone = input.presentation?.tone;
  if (presentationTitle) {
    return { title: localizeSystemNoticeTitle(presentationTitle), tone: presentationTone ?? "neutral" };
  }

  const body = input.body ?? "";
  const code = retryFailureCode(body);

  if (code === "claude_auth_required") {
    return {
      title: translateInstant("Task paused — Claude needs re-authentication", { defaultValue: "Task paused — Claude needs re-authentication" }),
      tone: presentationTone ?? "warning",
    };
  }
  if (code === "configuration_incomplete" || body.includes("secret/env bindings are missing")) {
    return {
      title: translateInstant("Task paused — a secret/config binding is missing", { defaultValue: "Task paused — a secret/config binding is missing" }),
      tone: presentationTone ?? "warning",
    };
  }
  if (code === "workspace_validation_failed" || body.includes("workspace failed validation")) {
    return {
      title: translateInstant("Task paused — workspace problem", { defaultValue: "Task paused — workspace problem" }),
      tone: presentationTone ?? "warning",
    };
  }
  if (body.includes("no live execution path")
    || /^Paperclip tried to (?:start|continue) this task again\b/.test(body.trim())) {
    const owner = recoveryOwnerName(body);
    return {
      title: owner
        ? translateInstant("systemNotice.title.taskPausedWaitingOn", { owner, defaultValue: `Task paused — waiting on ${owner}` })
        : translateInstant("Task could not continue", { defaultValue: "Task could not continue" }),
      tone: presentationTone ?? "warning",
    };
  }

  return {
    title: translateInstant("System update", { defaultValue: "System update" }),
    tone: presentationTone ?? "neutral",
    detail: firstSentence(body),
  };
}
