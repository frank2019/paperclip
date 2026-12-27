import { translateInstant } from "@/i18n";
import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isMacPlatform } from "@/lib/keyboardShortcuts";

interface ShortcutEntry {
  keys: string[];
  label: string;
  /** Render keys as a simultaneous chord (joined with "+") rather than a
   *  "then" sequence. */
  combo?: boolean;
}

interface ShortcutSection {
  title: string;
  shortcuts: ShortcutEntry[];
}

function buildSections(coordinatorDecisions: boolean): ShortcutSection[] {
  const modKey = isMacPlatform() ? "⌘" : "Ctrl";
  const decisionsShortcuts: ShortcutEntry[] = coordinatorDecisions
    ? [
        { keys: ["j"], label: translateInstant("Move down", { defaultValue: "Move down" }) },
        { keys: ["↓"], label: translateInstant("Move down", { defaultValue: "Move down" }) },
        { keys: ["k"], label: translateInstant("Move up", { defaultValue: "Move up" }) },
        { keys: ["↑"], label: translateInstant("Move up", { defaultValue: "Move up" }) },
        { keys: [modKey, "Enter"], label: "Run primary card action", combo: true },
        { keys: ["Enter"], label: "Preview artifact or open decision" },
        { keys: ["o"], label: "Open linked task" },
        { keys: ["y"], label: "Archive selected card" },
        { keys: ["u"], label: "Undo last archive" },
        { keys: ["m"], label: "Open card actions menu" },
        { keys: ["Esc"], label: translateInstant("agents.bulk.clearSelection", { defaultValue: "Clear selection" }) },
        { keys: [modKey], label: "Hold to show button shortcut badges" },
      ]
    : [
        { keys: ["j"], label: translateInstant("Move down", { defaultValue: "Move down" }) },
        { keys: ["↓"], label: translateInstant("Move down", { defaultValue: "Move down" }) },
        { keys: ["k"], label: translateInstant("Move up", { defaultValue: "Move up" }) },
        { keys: ["↑"], label: translateInstant("Move up", { defaultValue: "Move up" }) },
        { keys: ["Enter"], label: "Expand or collapse decision" },
        { keys: ["x"], label: "Dismiss decision" },
        { keys: ["y"], label: "Dismiss decision" },
      ];
  return [
    {
      title: translateInstant("Inbox", { defaultValue: "Inbox" }),
      shortcuts: [
        { keys: ["j"], label: translateInstant("Move down", { defaultValue: "Move down" }) },
        { keys: ["↓"], label: translateInstant("Move down", { defaultValue: "Move down" }) },
        { keys: ["k"], label: translateInstant("Move up", { defaultValue: "Move up" }) },
        { keys: ["↑"], label: translateInstant("Move up", { defaultValue: "Move up" }) },
        { keys: ["←"], label: translateInstant("Collapse selected group", { defaultValue: "Collapse selected group" }) },
        { keys: ["→"], label: translateInstant("Expand selected group", { defaultValue: "Expand selected group" }) },
        { keys: ["Enter"], label: translateInstant("Open selected item", { defaultValue: "Open selected item" }) },
        { keys: ["a"], label: translateInstant("Archive item", { defaultValue: "Archive item" }) },
        { keys: ["y"], label: translateInstant("Archive item", { defaultValue: "Archive item" }) },
        { keys: ["r"], label: translateInstant("Mark as read", { defaultValue: "Mark as read" }) },
        { keys: ["U"], label: translateInstant("Mark as unread", { defaultValue: "Mark as unread" }) },
      ],
    },
    {
      title: translateInstant("keyboardShortcuts.section.taskDetail", { defaultValue: "Task detail" }),
      shortcuts: [
        { keys: ["y"], label: translateInstant("Quick-archive back to inbox", { defaultValue: "Quick-archive back to inbox" }) },
        { keys: ["g", "i"], label: translateInstant("Go to inbox", { defaultValue: "Go to inbox" }) },
        { keys: ["g", "c"], label: translateInstant("Focus comment composer", { defaultValue: "Focus comment composer" }) },
      ],
    },
    {
      title: translateInstant("companySettings.decisions.title", { defaultValue: "Decisions" }),
      shortcuts: decisionsShortcuts,
    },
    {
      title: translateInstant("Global", { defaultValue: "Global" }),
      shortcuts: [
        { keys: ["/"], label: translateInstant("Search current page or quick search", { defaultValue: "Search current page or quick search" }) },
        { keys: ["c"], label: translateInstant("New task", { defaultValue: "New task" }) },
        { keys: ["["], label: translateInstant("Toggle sidebar", { defaultValue: "Toggle sidebar" }) },
        { keys: ["]"], label: translateInstant("Toggle panel", { defaultValue: "Toggle panel" }) },
        { keys: ["?"], label: translateInstant("Show keyboard shortcuts", { defaultValue: "Show keyboard shortcuts" }) },
      ],
    },
  ];
}

function KeyCap({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-border bg-muted px-1.5 font-mono text-xs font-medium text-foreground shadow-(--shadow-extract-10)">
      {children}
    </kbd>
  );
}

export function KeyboardShortcutsCheatsheetContent({
  coordinatorDecisions = true,
}: {
  coordinatorDecisions?: boolean;
} = {}) {
  const sections = buildSections(coordinatorDecisions);
  return (
    <>
      <div className="max-h-(--sz-70vh) overflow-y-auto divide-y divide-border border-t border-border">
        {sections.map((section) => (
          <div key={section.title} className="px-5 py-3">
            <h3 className="mb-2 text-(length:--text-micro) font-semibold uppercase tracking-wider text-muted-foreground">
              {section.title}
            </h3>
            <div className="space-y-1.5">
              {section.shortcuts.map((shortcut) => (
                <div
                  key={shortcut.label + shortcut.keys.join()}
                  className="flex items-center justify-between gap-4"
                >
                  <span className="text-sm text-foreground/90">{shortcut.label}</span>
                  <div className="flex items-center gap-1">
                    {shortcut.keys.map((key, i) => (
                      <span key={key} className="flex items-center gap-1">
                        {i > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {shortcut.combo ? "+" : translateInstant("then", { defaultValue: "then" })}
                          </span>
                        )}
                        <KeyCap>{key}</KeyCap>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="border-t border-border px-5 py-3">
        <p className="text-xs text-muted-foreground">
          {translateInstant("keyboardShortcuts.pressEscPrefix")}{" "}<KeyCap>{translateInstant("Esc")}</KeyCap> {translateInstant("to close &middot; Shortcuts are disabled in text fields")}</p>
      </div>
    </>
  );
}

export function KeyboardShortcutsCheatsheet({
  open,
  onOpenChange,
  coordinatorDecisions = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coordinatorDecisions?: boolean;
}) {
  useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md gap-0 p-0 overflow-hidden" showCloseButton={false}>
        <DialogHeader className="px-5 pt-5 pb-3">
          <DialogTitle className="text-base">{translateInstant("keyboardShortcuts.title")}</DialogTitle>
        </DialogHeader>
        <KeyboardShortcutsCheatsheetContent coordinatorDecisions={coordinatorDecisions} />
      </DialogContent>
    </Dialog>
  );
}
