import { translateInstant } from "@/i18n";
import { useId } from "react";
import { Check, Circle, Loader2 } from "lucide-react";
import { AGENT_ROLES, type CreateGrokInvitation, type DotPairing, type GrokConnection } from "@paperclipai/shared";
import { AdapterMark } from "../AdapterMark";
import { AgentSetupPrompt } from "../AgentSetupPrompt";
import { Button, buttonVariants } from "../ui/button";
import { CopyText } from "../CopyText";
import { Input } from "../ui/input";
import { NativeSelect } from "../ui/select";
import { DialogDescription, DialogTitle } from "../ui/dialog";
import { buildGrokAccessPrompt, buildGrokRoutinePrompt } from "@/lib/grok-bot-setup-prompt";
import { Link } from "@/lib/router";
import { displayAgentRole } from "@/lib/agent-role";

export type GrokSetupStep = 0 | 1 | 2 | 3;
export interface GrokBotSetupContentProps {
  step: GrokSetupStep; companyName: string; details: CreateGrokInvitation;
  created: boolean; loading?: boolean; busy?: boolean; error?: string; accessEnded?: boolean; awaitingVerification?: boolean;
  managers: Array<{ id: string; name: string }>;
  connection?: GrokConnection; pairing: DotPairing | null; approvalHref?: string;
  webhookUrl: string; webhookKey: string; editingCredentials?: boolean;
  onEditCredentials?: () => void;
  onDetails: (details: CreateGrokInvitation) => void;
  onCredentials: (url: string, key: string) => void;
  onBack: () => void; onExit: () => void; onNext: () => void; onRetry: () => void;
}
const steps = ["Identify Bot", "Connect access", "Enable assignments", "Verify"];
export function GrokBotSetupContent(p: GrokBotSetupContentProps) {
  const pairingCodeId = useId();
  const binding = p.connection?.binding;
  const routine = binding?.routine;
  const exchange = routine?.lastExchange?.kind === "verify" ? routine.lastExchange : null;
  const replied = binding?.connected && !p.awaitingVerification && !!routine?.verified;
  const delivered = replied || !p.awaitingVerification && (exchange?.status === "accepted" || exchange?.status === "acknowledged");
  const ready = binding?.connected && replied && p.connection?.agentLifecycleState === "ready" && !!p.connection.canConfigureConnection && !routine?.recoveryNeeded;
  const pending = p.awaitingVerification || exchange && ["prepared", "sending", "accepted"].includes(exchange.status) && Date.parse(exchange.expiresAt) > Date.now();
  const nextDisabled = p.busy || p.loading || p.accessEnded || !!p.approvalHref
    || p.step === 0 && (!p.details.name.trim() || !p.details.botName.trim())
    || p.step === 1 && !binding?.connected
    || p.step === 2 && ((!routine?.configured || p.editingCredentials) && (!p.webhookUrl || !p.webhookKey))
    || p.step === 3 && !ready && (!!pending || !!routine?.recoveryNeeded || !!replied);
  return <>
    <div className="min-h-0 space-y-6 overflow-y-auto px-6 pb-6 pt-8 sm:px-8">
      <div className="space-y-3 pr-5">
        <AdapterMark type="grok_bot" className="size-10" />
        <DialogTitle className="text-xl font-semibold tracking-tight">{ready ? translateInstant("Your Grok Bot is connected", { defaultValue: "Your Grok Bot is connected" }) : translateInstant("Connect your Grok Bot", { defaultValue: "Connect your Grok Bot" })}</DialogTitle>
        <DialogDescription className="text-sm leading-relaxed">{ready ? translateInstant("newAgent.grokBotCanWork", { bot: p.details.botName, company: p.companyName, defaultValue: `${p.details.botName} can receive assignments and work with ${p.companyName}.` }) : translateInstant("newAgent.grokBringExisting", { company: p.companyName, defaultValue: `Bring an existing Bot into ${p.companyName}. It continues to run in Grok Bot.` })}</DialogDescription>
      </div>
      <ol aria-label={translateInstant("Grok Bot setup", { defaultValue: "Grok Bot setup" })} className="grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
        {steps.map((label, index) => <li key={label} aria-current={p.step === index ? "step" : undefined} className={p.step === index ? "font-medium text-foreground" : ""}>{index + 1}. {label}</li>)}
      </ol>
      {p.error && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{p.error}</p><Button variant="outline" disabled={p.busy} onClick={p.onRetry}>{translateInstant("Try again", { defaultValue: "Try again" })}</Button></div>}
      {p.loading ? <p role="status" className="text-sm text-muted-foreground">{translateInstant("Restoring saved setup…", { defaultValue: "Restoring saved setup…" })}</p> : p.approvalHref ? <p className="text-sm text-muted-foreground">{translateInstant("An organization admin needs to approve this agent. Setup is saved and will resume after approval.", { defaultValue: "An organization admin needs to approve this agent. Setup is saved and will resume after approval." })}</p> : p.accessEnded ? <p role="status" className="text-sm text-muted-foreground">{translateInstant("Agent access ended. Save and exit, then open this agent’s Runtime settings to disconnect the old connection and set up access again.", { defaultValue: "Agent access ended. Save and exit, then open this agent’s Runtime settings to disconnect the old connection and set up access again." })}</p> : <>
        {p.step === 0 && <div className="space-y-4">
          <label className="block space-y-2 text-sm"><span>{translateInstant("secretsImport.paperclipName", { defaultValue: "Paperclip name" })}</span><Input value={p.details.name} disabled={p.created} onChange={e => p.onDetails({ ...p.details, name: e.target.value })} autoComplete="off" maxLength={100} /></label>
          <label className="block space-y-2 text-sm"><span>{translateInstant("Bot name in Grok", { defaultValue: "Bot name in Grok" })}</span><Input value={p.details.botName} disabled={p.created} onChange={e => p.onDetails({ ...p.details, botName: e.target.value })} autoComplete="off" maxLength={100} /></label>
          <p className="text-xs text-muted-foreground">{translateInstant("Use the name shown in the Grok Bot desktop app. Bot web links may no longer work.", { defaultValue: "Use the name shown in the Grok Bot desktop app. Bot web links may no longer work." })}</p>
          <label className="block space-y-2 text-sm"><span>{translateInstant("Role", { defaultValue: "Role" })}</span><NativeSelect disabled={p.created} value={p.details.role ?? "general"} onChange={e => p.onDetails({ ...p.details, role: e.target.value as CreateGrokInvitation["role"] })}>{AGENT_ROLES.map(role => <option key={role} value={role}>{displayAgentRole(role)}</option>)}</NativeSelect></label>
          <label className="block space-y-2 text-sm"><span>{translateInstant("teamCatalog.step.target_manager", { defaultValue: "Manager" })}</span><NativeSelect disabled={p.created} value={p.details.reportsTo ?? ""} onChange={e => p.onDetails({ ...p.details, reportsTo: e.target.value || null })}><option value="">{translateInstant("No manager", { defaultValue: "No manager" })}</option>{p.managers.map(manager => <option key={manager.id} value={manager.id}>{manager.name}</option>)}</NativeSelect></label>
        </div>}
        {p.step === 1 && <div className="space-y-4 text-sm">
          <p>{translateInstant("Copy the connection instructions into your Bot’s chat. Add the custom MCP plugin and complete its browser authorization.", { defaultValue: "Copy the connection instructions into your Bot’s chat. Add the custom MCP plugin and complete its browser authorization." })}</p>
          {p.connection?.resourceUrl && <AgentSetupPrompt prompt={buildGrokAccessPrompt(p.connection.resourceUrl, p.details.botName)} label={translateInstant("Copy connection instructions", { defaultValue: "Copy connection instructions" })} title={translateInstant("Connect Paperclip access", { defaultValue: "Connect Paperclip access" })} description={translateInstant("Send these instructions to your Bot. The pairing code stays in your browser.", { defaultValue: "Send these instructions to your Bot. The pairing code stays in your browser." })} />}
          {!binding?.connected && p.pairing && <div className="space-y-2">
            <label htmlFor={pairingCodeId}>{translateInstant("One-use pairing code", { defaultValue: "One-use pairing code" })}</label>
            <div className="flex items-center gap-2">
              <Input id={pairingCodeId} value={p.pairing.pairingCode} readOnly type="password" autoComplete="off" />
              <CopyText text={p.pairing.pairingCode} ariaLabel={translateInstant("newAgent.copyPairingCode", { defaultValue: "Copy pairing code" })} className={buttonVariants({ variant: "outline", size: "sm" })}>{translateInstant("agentConfig.copyCode", { defaultValue: "Copy code" })}</CopyText>
            </div>
            <p className="text-xs text-muted-foreground">{translateInstant("newAgent.grok.pairingCodeDescription", {
  time: new Date(p.pairing.expiresAt).toLocaleTimeString(),
  defaultValue: `Copy this code into Paperclip’s authorization page. Do not paste it into Bot chat. Expires ${new Date(p.pairing.expiresAt).toLocaleTimeString()}.`,
})}</p>
          </div>}
          <p role="status" aria-live="polite" className="text-muted-foreground">{binding?.connected ? translateInstant("Agent access connected.", { defaultValue: "Agent access connected." }) : translateInstant("Watching for authorization. This connection works as the named agent.", { defaultValue: "Watching for authorization. This connection works as the named agent." })}</p>
          <p className="text-xs text-muted-foreground">{translateInstant("Grok plugins are account-wide. Linking one Bot does not isolate its credentials from other Bots on your account.", { defaultValue: "Grok plugins are account-wide. Linking one Bot does not isolate its credentials from other Bots on your account." })}</p>
        </div>}
        {p.step === 2 && <div className="space-y-4 text-sm">
          <p>{translateInstant("Ask your Bot to create a webhook-only routine, then open its Webhook panel in the desktop app.", { defaultValue: "Ask your Bot to create a webhook-only routine, then open its Webhook panel in the desktop app." })}</p>
          {binding && <AgentSetupPrompt prompt={buildGrokRoutinePrompt(binding.id, p.details.botName)} label={translateInstant("Copy routine instructions", { defaultValue: "Copy routine instructions" })} title={translateInstant("Enable assignments", { defaultValue: "Enable assignments" })} description={translateInstant("Send this to the connected Bot. The routine wakes it when Paperclip work changes.", { defaultValue: "Send this to the connected Bot. The routine wakes it when Paperclip work changes." })} />}
          <p className="text-xs text-muted-foreground">{translateInstant("If clicking the routine does nothing, use the “Webhook URL” navigation link the Bot supplies.", { defaultValue: "If clicking the routine does nothing, use the “Webhook URL” navigation link the Bot supplies." })}</p>
          {routine?.configured && !p.editingCredentials && !p.webhookUrl && !p.webhookKey ? <div className="space-y-2"><p role="status" className="text-muted-foreground">{translateInstant("Routine credentials are stored. Continue to verify both directions.", { defaultValue: "Routine credentials are stored. Continue to verify both directions." })}</p>{p.onEditCredentials && <Button variant="outline" onClick={p.onEditCredentials} disabled={p.busy}>{translateInstant("Replace routine credentials", { defaultValue: "Replace routine credentials" })}</Button>}</div> : <>
            <label className="block space-y-2"><span>{translateInstant("Webhook URL", { defaultValue: "Webhook URL" })}</span><Input value={p.webhookUrl} onChange={e => p.onCredentials(e.target.value, p.webhookKey)} type="password" autoComplete="off" spellCheck={false} /></label>
            <label className="block space-y-2"><span>{translateInstant("Webhook key", { defaultValue: "Webhook key" })}</span><Input value={p.webhookKey} onChange={e => p.onCredentials(p.webhookUrl, e.target.value)} type="password" autoComplete="off" spellCheck={false} /></label>
          </>}
          <p className="text-xs text-muted-foreground">{translateInstant("Copy these fields directly from Grok into Paperclip. Credentials are stored securely and are never included in instructions.", { defaultValue: "Copy these fields directly from Grok into Paperclip. Credentials are stored securely and are never included in instructions." })}</p>
        </div>}
        {p.step === 3 && <section aria-label={translateInstant("Grok connection checks", { defaultValue: "Grok connection checks" })} className="space-y-4 text-sm">
          {[{ label: translateInstant("Assignment delivered", { defaultValue: "Assignment delivered" }), done: delivered }, { label: translateInstant("Reply received", { defaultValue: "Reply received" }), done: replied }].map(check => <p key={check.label} className="flex items-center gap-3">{check.done ? <Check className="size-4" /> : pending ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <Circle className="size-4 text-muted-foreground" />}{check.label}<span className="text-muted-foreground">{check.done ? translateInstant("Complete", { defaultValue: "Complete" }) : translateInstant("apps.gateways.activity.outcome.waiting", { defaultValue: "Waiting" })}</span></p>)}
          <p role="status" aria-live="polite" className="text-muted-foreground">{routine?.recoveryNeeded ? translateInstant("Recovery needed. Inspect Grok’s activity in this agent’s configuration before another delivery.", { defaultValue: "Recovery needed. Inspect Grok’s activity in this agent’s configuration before another delivery." }) : p.awaitingVerification ? translateInstant("Waiting for an authenticated reply to the new check.", { defaultValue: "Waiting for an authenticated reply to the new check." }) : ready ? translateInstant("Both directions verified. Your Bot is ready for tasks.", { defaultValue: "Both directions verified. Your Bot is ready for tasks." }) : replied ? translateInstant("Both directions verified. Paperclip is finishing agent setup.", { defaultValue: "Both directions verified. Paperclip is finishing agent setup." }) : exchange?.status === "rejected" ? translateInstant("The routine rejected delivery. Check its URL and key, then try again.", { defaultValue: "The routine rejected delivery. Check its URL and key, then try again." }) : delivered ? translateInstant("The routine accepted delivery. Waiting for an authenticated reply to Paperclip.", { defaultValue: "The routine accepted delivery. Waiting for an authenticated reply to Paperclip." }) : translateInstant("Send a harmless challenge. This creates no task.", { defaultValue: "Send a harmless challenge. This creates no task." })}</p>
          <p className="text-xs text-muted-foreground">{translateInstant("Grok runs externally. Usage and spending are not reported. Paperclip contact does not prove the Bot is continuously available.", { defaultValue: "Grok runs externally. Usage and spending are not reported. Paperclip contact does not prove the Bot is continuously available." })}</p>
        </section>}
      </>}
    </div>
    <div className="flex items-center justify-between gap-3 border-t px-6 py-4 sm:px-8">
      <div className="flex items-center gap-2"><Button variant="ghost" onClick={p.onBack} disabled={p.busy}>{translateInstant("Back", { defaultValue: "Back" })}</Button><Button variant="ghost" onClick={p.onExit} disabled={p.busy}>{translateInstant("Save & exit", { defaultValue: "Save & exit" })}</Button></div>
      {p.approvalHref ? <Button asChild><Link to={p.approvalHref} onClick={p.onExit}>{translateInstant("Review approval", { defaultValue: "Review approval" })}</Link></Button> : <Button onClick={p.onNext} disabled={nextDisabled}>{p.busy ? translateInstant("Saving…", { defaultValue: "Saving…" }) : ready ? translateInstant("Done", { defaultValue: "Done" }) : p.step === 3 ? pending ? translateInstant("Waiting for reply…", { defaultValue: "Waiting for reply…" }) : replied ? translateInstant("newAgent.dotProgressFinishing", { defaultValue: "Finishing setup…" }) : translateInstant("Verify connection", { defaultValue: "Verify connection" }) : translateInstant("Continue", { defaultValue: "Continue" })}</Button>}
    </div>
  </>;
}
