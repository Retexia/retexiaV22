"use client";

import { Alert, Badge, Button, Card, Switch } from "@retexia/ui";
import { RefreshCw } from "lucide-react";
import { setScale, syncNow } from "@/app/feeder/(app)/scale/actions";
import { ago, useAct } from "@/components/feeder/auto-comment/shared";

export type ScaleStatus = {
  enabled: boolean;
  mode: "suggest" | "auto";
  target: number;
  last_run_at: string | null;
  problem: string | null;
  available: number;
  /** stale: not read in the last 2 hours (worked out on the server). */
  watched: { id: string; name: string | null; currency: string; last_sync_at: string | null; sync_problem: string | null; stale: boolean }[];
};

/** On every tab: on / off, Suggest or Auto, the ad accounts, Sync now, and what needs attention. */
export function ScaleStatusBar({ status }: { status: ScaleStatus }) {
  const { pending, go } = useAct();
  const on = status.enabled;
  const ready = status.watched.length > 0;
  // The account read longest ago (one stuck account mustn't hide behind a fresh one).
  const last = status.watched.some((a) => !a.last_sync_at) ? null : (status.watched.map((a) => a.last_sync_at!).sort()[0] ?? status.last_run_at);
  const stale = status.watched.filter((a) => !a.sync_problem && a.stale);
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="type-h3 text-ink">{status.watched.length > 1 ? "Ad accounts" : "Ad account"}</h2>
            {on ? <Badge tone="brand">{status.mode === "auto" ? "Auto mode: makes the changes" : "Suggest mode: you decide"}</Badge> : <Badge tone="neutral">Off</Badge>}
            <Badge tone="neutral">Target Rs {status.target.toLocaleString("en-US")} a lead</Badge>
          </div>
          <p className="type-small text-ink-muted">
            {ready ? status.watched.map((a) => `${a.name ?? `act_${a.id}`}${a.currency !== "LKR" ? ` (${a.currency})` : ""}`).join(" · ") : "No ad account chosen yet."}
            {ready ? (
              <>
                {status.watched.length > 1 ? " · oldest read " : " · read "}
                <time dateTime={last ?? undefined} suppressHydrationWarning>{ago(last)}</time>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {ready ? (
            <Button size="sm" variant="secondary" loading={pending} disabled={pending} onClick={() => go(() => syncNow())}>
              {pending ? null : <RefreshCw aria-hidden size={14} strokeWidth={1.75} />} Sync now
            </Button>
          ) : null}
          <div className="rounded-full border border-line bg-surface-raised px-4 py-2">
            <Switch checked={on} disabled={pending || (!ready && !on)} label={on ? "Scale is on" : "Scale is off"} onCheckedChange={(v) => go(() => setScale(v))} />
          </div>
        </div>
      </div>
      {!status.available ? (
        <Alert tone="info" title="Connect your ad account first" action={<Button size="sm" href="/connections#facebook">Open Connections</Button>}>
          Connect your Meta Business portfolio in Connections with a token that has ads_read and ads_management (or let Retexia connect your ad account). Scale reads your ads from there.
        </Alert>
      ) : !ready ? (
        <Alert tone="info" title="Choose the ad accounts Scale watches" action={<Button size="sm" href="/scale/settings">Open Settings</Button>}>
          Tick your ad accounts in Settings, then press Sync now.
        </Alert>
      ) : null}
      {status.problem ? <Alert tone="warning" title="Needs attention">{status.problem}</Alert> : null}
      {ready && stale.length ? (
        <Alert tone="info" title="Some numbers are not up to date yet">
          {stale.map((a) => a.name ?? `act_${a.id}`).join(", ")} {stale.length === 1 ? "wasn't" : "weren't"} read in the last 2 hours. Scale reads them at its next check, or press Sync now.
        </Alert>
      ) : null}
      {ready && !on ? (
        <p className="type-small text-ink-muted">
          Scale is off: nothing changes on your ads by itself. Sync now still reads your ads and shows suggestions you can apply one by one. Switch it on to check every hour{status.mode === "auto" ? " and make the changes Auto mode allows" : ""}.
        </p>
      ) : null}
    </Card>
  );
}
