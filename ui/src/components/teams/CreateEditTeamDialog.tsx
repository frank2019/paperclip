import { translateInstant } from "@/i18n";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TeamPrivacyField } from "./TeamPrivacyField";
import type {
  CreateTeamInput,
  TeamDefaultVisibility,
  TeamSummary,
} from "./types";

export interface CreateEditTeamDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  initialTeam?: Pick<TeamSummary, "name" | "defaultVisibility"> | null;
  onSubmit: (input: CreateTeamInput) => void;
  isSubmitting?: boolean;
}

export function CreateEditTeamDialog({
  open,
  onOpenChange,
  mode,
  initialTeam = null,
  onSubmit,
  isSubmitting = false,
}: CreateEditTeamDialogProps) {
  const [name, setName] = useState(initialTeam?.name ?? "");
  const [defaultVisibility, setDefaultVisibility] = useState<TeamDefaultVisibility>(
    initialTeam?.defaultVisibility ?? "team_private",
  );

  useEffect(() => {
    if (!open) return;
    setName(initialTeam?.name ?? "");
    setDefaultVisibility(initialTeam?.defaultVisibility ?? "team_private");
  }, [open, initialTeam]);

  const canSubmit = name.trim().length > 0 && !isSubmitting;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({
      name: name.trim(),
      defaultVisibility,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Create team" : "Edit team"}</DialogTitle>
          <DialogDescription className="sr-only">
            {mode === "create" ? "Set the team name and privacy." : "Update the team name and privacy."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="team-dialog-name">{translateInstant("Name", { defaultValue: "Name" })}</Label>
            <Input
              id="team-dialog-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sales"
              autoFocus
              required
            />
          </div>

          <TeamPrivacyField
            value={defaultVisibility}
            onValueChange={setDefaultVisibility}
          />

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="ghost"
              className="-ml-3"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              {translateInstant("Cancel", { defaultValue: "Cancel" })}
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {isSubmitting
                ? mode === "create"
                  ? translateInstant("Creating…", { defaultValue: "Creating…" })
                  : translateInstant("Saving…", { defaultValue: "Saving…" })
                : mode === "create"
                  ? "Create team"
                  : translateInstant("Save changes", { defaultValue: "Save changes" })}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
