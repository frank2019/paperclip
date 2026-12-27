import { translateInstant, getLocaleRevision } from "@/i18n";
import { uiStyle } from "@/lib/ui-refresh";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Filter, User } from "lucide-react";
import type { Agent } from "@paperclipai/shared";
import { getAdapterDisplay } from "@/adapters/adapter-display-registry";
import { aiConnectionsQueryOptions } from "@/lib/ai-connections-query";
import { companyUserDirectoryQueryOptions } from "@/lib/companyUserDirectoryQuery";
import {
  agentRosterFilterDefaultLabel,
  agentRosterFilterFields,
  agentRosterFilterLabel,
  agentRosterSearchDefaultLabel,
  agentRosterSearchLabel,
  buildAgentRosterIndex,
  countActiveAgentRosterFilters,
  emptyAgentRosterFilters,
  matchesAgentRosterFilters,
  normalizeAgentRosterFilters,
  searchAgentRosterFilterOptions,
  toggleAgentRosterFilterValue,
  type AgentRosterFilterField,
  type AgentRosterFilters as FilterState,
  type AgentRosterOption,
} from "@/lib/agent-roster-filters";
import { cn } from "@/lib/utils";
import { FilterGroup, FilterRow } from "@/components/CollectionFilterOptions";
import { deriveInitials } from "@/components/Identity";
import { AgentStatusCapsule } from "@/components/StatusBadge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FlyoutAppearanceProvider, FlyoutHeader } from "@/components/ui/flyout";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const emptyAgents: Agent[] = [];
const emptyQueries: Record<AgentRosterFilterField, string> = {
  model: "",
  status: "",
  harness: "",
  connection: "",
  createdBy: "",
};

function renderOptionIcon(field: AgentRosterFilterField, option: AgentRosterOption): ReactNode {
  if (field === "status") {
    return <AgentStatusCapsule status={option.value} />;
  }
  if (field === "harness") {
    const Icon = getAdapterDisplay(option.value).icon;
    return <Icon />;
  }
  if (field === "createdBy") {
    if (option.value === "unknown") {
      return <User />;
    }
    return (
      <Avatar size="xs">
        {option.avatarUrl ? <AvatarImage src={option.avatarUrl} alt="" /> : null}
        <AvatarFallback>{deriveInitials(option.label)}</AvatarFallback>
      </Avatar>
    );
  }
  return undefined;
}

/** Page-owned state keeps filters when switching views and isolates them by company. */
export function useAgentRosterFilters(companyId: string | null, agents: Agent[] = emptyAgents) {
  const locale = getLocaleRevision();
  const [selection, setSelection] = useState({ companyId, filters: emptyAgentRosterFilters });
  const rawFilters = selection.companyId === companyId ? selection.filters : emptyAgentRosterFilters;
  const accounts = useQuery(aiConnectionsQueryOptions(companyId));
  const userDirectory = useQuery(companyUserDirectoryQueryOptions(companyId));
  const index = useMemo(
    () => buildAgentRosterIndex(agents, accounts.data, userDirectory.data?.users),
    [agents, accounts.data, userDirectory.data?.users, locale],
  );
  const filters = useMemo(
    () => normalizeAgentRosterFilters(rawFilters, index.options),
    [rawFilters, index.options],
  );
  const activeCount = countActiveAgentRosterFilters(filters);
  const matches = useCallback(
    (agent: Agent) => matchesAgentRosterFilters(index.byAgentId.get(agent.id), filters),
    [index, filters],
  );
  return {
    filters,
    options: index.options,
    activeCount,
    onChange: (next: FilterState) => setSelection({ companyId, filters: next }),
    matches,
    connectionError: accounts.error,
    retryConnections: () => void accounts.refetch(),
    creatorError: userDirectory.error,
    retryCreators: () => void userDirectory.refetch(),
  };
}

export function AgentRosterFilters({
  filters,
  options,
  onChange,
  activeCount,
  count,
  connectionError,
  retryConnections,
  creatorError,
  retryCreators,
  compact = false,
}: {
  filters: FilterState;
  options: Record<AgentRosterFilterField, AgentRosterOption[]>;
  onChange: (filters: FilterState) => void;
  activeCount: number;
  count: number;
  compact?: boolean;
  connectionError?: unknown;
  retryConnections: () => void;
  creatorError?: unknown;
  retryCreators?: () => void;
}) {
  const [queries, setQueries] = useState<Record<AgentRosterFilterField, string>>(emptyQueries);

  return (
    <FlyoutAppearanceProvider appearance="refreshed">
      <div
        data-canonical-toolbar="agent-filters"
        role="toolbar"
        aria-label={translateInstant("agents.filters.toolbar", { defaultValue: "Agent filters" })}
        className={cn("flex flex-wrap items-center gap-3", !compact && "justify-between")}
      >
        <Popover onOpenChange={(open) => { if (!open) setQueries(emptyQueries); }}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant={compact ? "outline" : "ghost"}
              size="icon"
              aria-label={translateInstant("agentMultiSelect.filterPlaceholder", { defaultValue: "Filter agents" })}
              title={activeCount ? translateInstant("agents.filters.count", { count: activeCount, defaultValue: `Filters: ${activeCount}` }) : translateInstant("agentMultiSelect.filterPlaceholder", { defaultValue: "Filter agents" })}
              data-active={activeCount > 0}
              className={cn(
                "relative shrink-0",
                compact && "design-toolbar-button design-toolbar-icon",
                activeCount > 0 && uiStyle("text-blue-600 dark:text-blue-400", "text-info"),
              )}
            >
              <Filter className="size-3.5" aria-hidden />
              {activeCount > 0 && (
                <span
                  aria-hidden
                  className={`absolute -right-1 -top-1 ${uiStyle("flex size-3.5 items-center justify-center rounded-full bg-blue-600 text-(length:--text-nano) font-bold text-white", "count-badge count-compact count-filter")}`}
                >
                  {activeCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            aria-label={translateInstant("agents.filters.choices", { defaultValue: "Agent filter choices" })}
            align="start"
            collisionPadding={8}
            className="task-filters-popover"
          >
            <FlyoutHeader className="task-filters-header">
              <span>{activeCount > 0 ? translateInstant("agents.filters.count", { count: activeCount, defaultValue: `Filters: ${activeCount}` }) : translateInstant("agents.filters.title", { defaultValue: "Filters" })}</span>
              {activeCount > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    onChange(emptyAgentRosterFilters);
                    setQueries(emptyQueries);
                  }}
                >
                  {translateInstant("agents.filters.clear", { defaultValue: "Clear filters" })}
                </Button>
              ) : null}
            </FlyoutHeader>
            <div className="task-filters-grid">
              {agentRosterFilterFields.map((field) => {
                const selectedValues = filters[field];
                const selectedSet = new Set(selectedValues);
                const knownValues = new Set(options[field].map((option) => option.value));
                const missingSelected: AgentRosterOption[] = selectedValues
                  .filter((value) => !knownValues.has(value))
                  .map((value) => ({
                    value,
                    label: translateInstant("agents.filters.previouslySelected", {
                      field: agentRosterFilterLabel(field).toLowerCase(),
                      defaultValue: `Previously selected ${agentRosterFilterDefaultLabel(field).toLowerCase()}`,
                    }),
                  }));
                const allFieldOptions = [...missingSelected, ...options[field]];
                const visibleOptions = searchAgentRosterFilterOptions(allFieldOptions, queries[field]);
                return (
                  <FilterGroup
                    key={field}
                    title={agentRosterFilterLabel(field)}
                    optionsKey={field}
                    searchLabel={agentRosterSearchLabel(field)}
                    query={queries[field]}
                    onQueryChange={(value) => setQueries((current) => ({ ...current, [field]: value }))}
                  >
                    {visibleOptions.map((option) => (
                      <FilterRow
                        key={option.value}
                        label={option.label}
                        checked={selectedSet.has(option.value)}
                        onToggle={() =>
                          onChange({
                            ...filters,
                            [field]: toggleAgentRosterFilterValue(selectedValues, option.value),
                          })
                        }
                        icon={renderOptionIcon(field, option)}
                      />
                    ))}
                    {!visibleOptions.length ? (
                      <p className="task-filter-empty">
                        {queries[field].trim()
                          ? translateInstant("agents.filters.noMatches", {
                              field: agentRosterSearchLabel(field),
                              defaultValue: `No ${agentRosterSearchDefaultLabel(field)} match.`,
                            })
                          : translateInstant("agents.filters.noneAvailable", {
                              field: agentRosterSearchLabel(field),
                              defaultValue: `No ${agentRosterSearchDefaultLabel(field)} available.`,
                            })}
                      </p>
                    ) : null}
                  </FilterGroup>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
        {!compact && <span className="text-xs text-muted-foreground">{count} {count === 1 ? translateInstant("agent", { defaultValue: "agent" }) : translateInstant("agents", { defaultValue: "agents" })}</span>}
        {!!connectionError && (
          <p role="alert" className="basis-full text-xs text-destructive">
            {translateInstant("agents.filters.connectionNamesLoadFailed", { defaultValue: "Connection names couldn’t be loaded." })}{" "}
            <Button variant="link" size="sm" onClick={retryConnections}>{translateInstant("Retry", { defaultValue: "Retry" })}</Button>
          </p>
        )}
        {!!creatorError && retryCreators && (
          <p role="alert" className="basis-full text-xs text-destructive">
            {translateInstant("agents.filters.creatorNamesLoadFailed", { defaultValue: "Creator names couldn’t be loaded." })}{" "}
            <Button variant="link" size="sm" onClick={retryCreators}>{translateInstant("Retry", { defaultValue: "Retry" })}</Button>
          </p>
        )}
      </div>
    </FlyoutAppearanceProvider>
  );
}
