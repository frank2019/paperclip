import { translateInstant } from "@/i18n";
import type { ReactNode } from "react";
import { Check, Grid3x3, Layers, LayoutGrid, List, type LucideIcon } from "lucide-react";
import type { ArtifactGroupBy, ArtifactKindFilter } from "@/api/artifacts";
import { TabFilters, type TabSize } from "@/components/TabBar";
import { Button } from "@/components/ui/button";
import { ToolbarSearch } from "@/components/ToolbarSearch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export const ARTIFACT_KIND_FILTERS: { value: ArtifactKindFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "image", label: "Images" },
  { value: "video", label: "Videos" },
  { value: "document", label: "Documents" },
  { value: "text", label: "Text" },
  { value: "file", label: "Files" },
];

export const ARTIFACT_GROUP_OPTIONS: { value: ArtifactGroupBy; label: string }[] = [
  { value: "none", label: "None" },
  { value: "task", label: "Task" },
  { value: "parent_task", label: "Parent task" },
];

export function artifactGroupByLabel(value: ArtifactGroupBy): string {
  const label = ARTIFACT_GROUP_OPTIONS.find((option) => option.value === value)?.label ?? "None";
  return translateInstant(label, { defaultValue: label });
}

/** Canonical collection filters; compact standalone, standard in the toolbar. */
export function ArtifactKindFilters({ kind, onKindChange, size = "compact" }: { kind: ArtifactKindFilter; onKindChange: (value: ArtifactKindFilter) => void; size?: TabSize }) {
  return <TabFilters items={ARTIFACT_KIND_FILTERS.map((item) => ({ ...item, label: translateInstant(item.label, { defaultValue: item.label }) }))} value={kind} onValueChange={onKindChange} size={size} label={translateInstant("artifacts.filterAria", { defaultValue: "Filter artifacts by type" })} />;
}

export type ArtifactsLayout = "grid" | "compact" | "list";

const LAYOUTS: { value: ArtifactsLayout; key: string; label: string; icon: LucideIcon }[] = [
  { value: "grid", key: "artifacts.gridView", label: "Grid view", icon: LayoutGrid },
  { value: "compact", key: "artifacts.compactGridView", label: "Compact grid view", icon: Grid3x3 },
  { value: "list", key: "artifacts.listView", label: "List view", icon: List },
];

export function ArtifactLayoutToggle({ layout, onLayoutChange }: { layout: ArtifactsLayout; onLayoutChange: (layout: ArtifactsLayout) => void }) {
  return (
    <div className="design-view-toggle" role="group" aria-label={translateInstant("artifacts.layoutAria", { defaultValue: "Artifact layout" })} data-testid="artifact-layout-toggle">
      {LAYOUTS.map(({ value, key, label, icon: Icon }) => (
          <Button key={value} type="button" size="icon-sm" variant={layout === value ? "secondary" : "ghost"} className="design-toolbar-icon" onClick={() => onLayoutChange(value)} title={translateInstant(key, { defaultValue: label })} aria-label={translateInstant(key, { defaultValue: label })} aria-pressed={layout === value} data-testid={`artifact-layout-${value}`}>
            <Icon aria-hidden />
          </Button>
      ))}
    </div>
  );
}

export interface ArtifactsToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  groupBy: ArtifactGroupBy;
  onGroupByChange: (value: ArtifactGroupBy) => void;
  kind: ArtifactKindFilter;
  onKindChange: (value: ArtifactKindFilter) => void;
  /** Replaces the kind filter row (Artifacts V1 shows its own view tabs). */
  filters?: ReactNode;
  viewControls?: ReactNode;
}

/** Shared shipped Artifacts controls. Canonical proposal: Components / Toolbars / Artifacts. */
export function ArtifactsToolbar({ query: draftQuery, onQueryChange: setDraftQuery, groupBy, onGroupByChange: selectGroupBy, kind, onKindChange: selectKind, filters, viewControls }: ArtifactsToolbarProps) {
  const grouping = groupBy !== "none";
  return (
    <div data-canonical-toolbar="artifacts" role="toolbar" aria-label={translateInstant("artifacts.controlsAria", { defaultValue: "Artifacts controls" })} className="flex flex-col items-start gap-4">
      <div className="design-toolbar-controls flex w-full flex-wrap items-center gap-4">
        <ToolbarSearch query={draftQuery} onQueryChange={setDraftQuery} label={translateInstant("artifacts.searchAria", { defaultValue: "Search artifacts" })} placeholder={translateInstant("artifacts.searchPlaceholder", { defaultValue: "Search artifacts…" })} clearLabel={translateInstant("artifacts.clearSearch", { defaultValue: "Clear artifact search" })} />

        {viewControls ?? <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={translateInstant("artifacts.groupAria", { group: artifactGroupByLabel(groupBy), defaultValue: `Group artifacts (currently ${artifactGroupByLabel(groupBy)})` })}
              title={translateInstant("artifacts.groupTitle", { defaultValue: "Group artifacts" })}
              data-testid="artifact-group-control"
              data-group-by={groupBy}
              data-active={grouping}
              className={cn("h-8 w-8 shrink-0", grouping && "bg-accent")}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel>{translateInstant("artifacts.groupBy", { defaultValue: "Group by" })}</DropdownMenuLabel>
            {ARTIFACT_GROUP_OPTIONS.map((option) => (
              <DropdownMenuItem
                key={option.value}
                data-testid={`artifact-group-option-${option.value}`}
                aria-selected={groupBy === option.value}
                onSelect={() => selectGroupBy(option.value)}
                className="justify-between"
              >
                {translateInstant(option.label, { defaultValue: option.label })}
                {groupBy === option.value ? <Check className="h-3.5 w-3.5" /> : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>}
      </div>
      {filters ?? <ArtifactKindFilters kind={kind} onKindChange={selectKind} size="standard" />}
    </div>
  );
}
