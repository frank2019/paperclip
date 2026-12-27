import { translateInstant } from "@/i18n";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Shown above a composer while a send waits for the connection. The text stays
 * on this device and resends with its original request ID, so it cannot post
 * twice; the user can resend now or take the text back with Cancel.
 *
 * Without `onResendNow` (a send saved by an older version, with no stored
 * request to replay) it only says the outcome is unknown and offers Cancel.
 */
export function PendingSendNotice({
  noun = "message",
  resending,
  stalled,
  persisted = false,
  onResendNow,
  onCancel,
  className,
}: {
  /** What is being sent: "comment", "task", "update". */
  noun?: string;
  resending: boolean;
  stalled: boolean;
  persisted?: boolean;
  onResendNow?: () => void;
  onCancel: () => void;
  className?: string;
}) {
  const replayable = Boolean(onResendNow);
  const localizedNoun = translateInstant(`pendingSend.noun.${noun}`, { defaultValue: noun });
  const title = replayable && resending
    ? translateInstant("pendingSend.title.resending", { defaultValue: "Sending…" })
    : replayable && !stalled
      ? translateInstant("pendingSend.title.whenReconnected", { defaultValue: "Sending when reconnected…" })
      : translateInstant("pendingSend.title.unconfirmed", {
          noun: localizedNoun,
          defaultValue: `We couldn’t confirm whether this ${noun} was sent.`,
        });
  const storage = persisted
    ? translateInstant("pendingSend.storage.persisted", {
        noun: localizedNoun,
        defaultValue: `Your ${noun} is saved on this device.`,
      })
    : translateInstant("pendingSend.storage.unavailable", {
        defaultValue: "Browser storage is unavailable. Keep this tab open or copy your text before leaving.",
      });
  const detail = replayable
    ? translateInstant("pendingSend.detail.replayable", {
        noun: localizedNoun,
        storage,
        defaultValue: `Paperclip may already have received this ${noun}. Cancel only stops retries. Check before sending again. ${storage}`,
      })
    : translateInstant("pendingSend.detail.unknown", {
        defaultValue: "It may already be in the conversation. Check it before sending again; Cancel keeps your text.",
      });
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pending-send-notice"
      className={cn("space-y-2 rounded-md border border-border bg-muted p-3 text-sm", className)}
    >
      <p className="flex items-center gap-2 font-medium">
        {resending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {title}
      </p>
      <p className="text-muted-foreground">{detail}</p>
      <div className="flex items-center gap-2">
        {onResendNow ? (
          <Button type="button" size="sm" variant="outline" disabled={resending} onClick={onResendNow}>
            {translateInstant("pendingSend.resendNow", { defaultValue: "Resend now" })}
          </Button>
        ) : null}
        <Button type="button" size="sm" variant="ghost" disabled={resending} onClick={onCancel}>
          {translateInstant("Cancel", { defaultValue: "Cancel" })}
        </Button>
      </div>
    </div>
  );
}
