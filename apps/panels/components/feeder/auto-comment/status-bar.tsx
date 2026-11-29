"use client";

import { Alert, Badge, Button, Card, Switch } from "@retexia/ui";
import { RefreshCw } from "lucide-react";
import { checkNow, setAutoComment } from "@/app/feeder/(app)/auto-comment/actions";
import type { CommentStatus } from "@/lib/feeder/auto-comment/data";
import { ago, useAct } from "./shared";

/** On every tab: which Pages, on / off, Check now, and what needs attention. */
export function StatusBar({ status }: { status: CommentStatus }) {
  const { pending, go } = useAct();
  const connected = status.connected;
  const on = status.settings.enabled;
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="type-h3 text-ink">{status.pages.length > 1 ? "Facebook Pages" : "Facebook Page"}</h2>
            {connected ? <Badge tone="success">Connected</Badge> : status.via === "partner" && status.partnerStatus === "requested" ? <Badge tone="warning">Waiting for Retexia</Badge> : <Badge tone="neutral">Not connected</Badge>}
            {on ? <Badge tone="brand">Answering comments</Badge> : null}
          </div>
          <p className="type-small text-ink-muted">
            {status.pages.length ? status.pages.map((p) => p.name ?? `Page ${p.id}`).join(" · ") : "Choose up to 2 Pages in Connections."}
            {on ? ` · last check ${ago(status.last_checked_at)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {on ? (
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => go(() => checkNow())}>
              <RefreshCw aria-hidden size={14} strokeWidth={1.75} /> Check now
            </Button>
          ) : null}
          <div className="rounded-full border border-line bg-surface-raised px-4 py-2">
            <Switch checked={on} disabled={pending || (!connected && !on)} label={on ? "Auto comment is on" : "Auto comment is off"} onCheckedChange={(v) => go(() => setAutoComment(v))} />
          </div>
        </div>
      </div>
      {!connected ? (
        <Alert tone="info" title="Connect your Facebook Pages first" action={<Button size="sm" href="/connections#facebook">Open Connections</Button>}>
          Connect your Meta Business portfolio in Connections and tick up to 2 Pages for Auto comment. A token with only Page permissions is enough.
        </Alert>
      ) : null}
      {on && status.problem ? <Alert tone="warning" title="Needs attention">{status.problem}</Alert> : null}
      {on && !status.problem ? <p className="type-small text-ink-muted">Only comments written after you switched it on ({ago(status.started_at)}) are answered. Checks run every minute.</p> : null}
    </Card>
  );
}
