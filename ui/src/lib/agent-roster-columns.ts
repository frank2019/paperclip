import { translateInstant } from "@/i18n";

export const agentRosterColumns = [
  { id: "status", get label() { return translateInstant("agents.filters.status", { defaultValue: "Status" }); } },
  { id: "harness", get label() { return translateInstant("agents.filters.harness", { defaultValue: "Harness" }); } },
  { id: "model", get label() { return translateInstant("agents.bulk.defaultModel", { defaultValue: "Default model" }); } },
  { id: "connection", get label() { return translateInstant("agents.filters.connection", { defaultValue: "Connection" }); } },
  { id: "createdBy", get label() { return translateInstant("agents.filters.createdBy", { defaultValue: "Created by" }); } },
] as const;

export type AgentRosterColumnId = (typeof agentRosterColumns)[number]["id"];

export const allAgentRosterColumns: readonly AgentRosterColumnId[] = agentRosterColumns.map(
  (column) => column.id,
);

export const defaultAgentRosterColumns: readonly AgentRosterColumnId[] = allAgentRosterColumns;

export function normalizeAgentRosterColumns(
  value: unknown,
  fallback: readonly AgentRosterColumnId[] = defaultAgentRosterColumns,
): AgentRosterColumnId[] {
  if (!Array.isArray(value)) return [...fallback];
  const selected = new Set(
    value.filter((id): id is AgentRosterColumnId =>
      allAgentRosterColumns.includes(id as AgentRosterColumnId),
    ),
  );
  return allAgentRosterColumns.filter((id) => selected.has(id));
}
