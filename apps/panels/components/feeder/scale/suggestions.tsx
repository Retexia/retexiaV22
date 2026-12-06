"use client";

import { Badge, Button, EmptyState } from "@retexia/ui";
import { ConfirmDialog } from "@retexia/ui/admin";
import { CheckCheck, Lightbulb, Undo2 } from "lucide-react";
import { useState } from "react";
import { applySuggestion, dismissSuggestion, undoChange } from "@/app/feeder/(app)/scale/actions";
import { ago, useAct } from "@/components/feeder/auto-comment/shared";
import type { Kind, Level } from "@/lib/feeder/scale/rules";
import { KIND, LEVEL, SOURCE, STATUS } from "./labels";

export type SuggestionItem = {
  id: string;
  kind: Kind;
  rule: string;
  level: Level;
  object_name: string | null;
  reason: string | null;
  status: string;
  source: string;
  error: string | null;
  created_at: string;
  done_at: string | null;
  /** Applied by itself at the next check (Scale on, Auto mode or an opt-in rule). */
  auto: boolean;
  undoable: boolean;
};

const APPLY: Record<Kind, string> = {
  budget_up: "Raise it",
  budget_down: "Lower it",
  budget_set: "Set it",
  pause: "Pause it",
  resume: "Switch on",
  duplicate: "Duplicate",
  fatigue: "Got it",
};

/** Open suggestions: why, and Apply / Dismiss. */
export function SuggestionList({ items, empty }: { items: SuggestionItem[]; empty?: string }) {
  const { pending, go } = useAct();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<SuggestionItem | null>(null);
  const act = (id: string, fn: () => ReturnType<typeof applySuggestion>) => {
    setBusy(id);
    void go(fn).finally(() => setBusy(null));
  };
  if (!items.length) {
    return (
      <EmptyState icon={<CheckCheck aria-hidden size={28} strokeWidth={1.5} />} title="Nothing to change right now">
        {empty ?? "Scale checks your ads every hour. New suggestions show up here when the numbers call for them."}
      </EmptyState>
    );
  }
  return (
    <>
      <ul className="flex flex-col divide-y divide-line">
        {items.map((x) => (
          <li key={x.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={KIND[x.kind].tone}>{KIND[x.kind].label}</Badge>
                <span className="type-caption text-ink-muted">{LEVEL[x.level]}</span>
                {x.auto ? <Badge tone="neutral">Applies by itself at the next check</Badge> : null}
              </div>
              <p className="type-label break-words text-ink">{x.object_name ?? "Unnamed"}</p>
              {x.reason ? <p className="type-small text-ink-muted">{x.reason}</p> : null}
            </div>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" disabled={pending} loading={busy === x.id} onClick={() => (x.kind === "duplicate" || x.kind === "pause" ? setConfirm(x) : act(x.id, () => applySuggestion(x.id)))}>
                {APPLY[x.kind]}
              </Button>
              {x.kind !== "fatigue" ? (
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(x.id, () => dismissSuggestion(x.id))}>
                  Dismiss
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => (o ? null : setConfirm(null))}
        danger={confirm?.kind === "pause"}
        title={confirm?.kind === "duplicate" ? "Duplicate this ad into a new ad set?" : `Pause this ${confirm ? LEVEL[confirm.level].toLowerCase() : ""}?`}
        description={
          confirm?.kind === "duplicate"
            ? "Facebook gets a copy of its ad set (same audience and budget) with only this ad in it, switched on. It spends its own budget, so your daily spend goes up by that much."
            : "It stops spending straight away. You can switch it back on with Undo, or in Ads Manager."
        }
        confirmLabel={confirm?.kind === "duplicate" ? "Duplicate" : "Pause"}
        onConfirm={() => {
          const c = confirm;
          setConfirm(null);
          if (c) act(c.id, () => applySuggestion(c.id));
        }}
      />
    </>
  );
}

/** What Scale (and you) changed: done / failed, by whom, and Undo. */
export function HistoryList({ items }: { items: SuggestionItem[] }) {
  const { pending, go } = useAct();
  const [busy, setBusy] = useState<string | null>(null);
  if (!items.length) {
    return (
      <EmptyState icon={<Lightbulb aria-hidden size={28} strokeWidth={1.5} />} title="No changes yet">
        Changes you apply, and the ones Auto mode makes, are listed here for 14 days, each with Undo.
      </EmptyState>
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-line">
      {items.map((x) => (
        <li key={x.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={STATUS[x.status]?.tone ?? "neutral"}>{STATUS[x.status]?.label ?? x.status}</Badge>
              <span className="type-label text-ink">{KIND[x.kind].label}</span>
              <span className="type-caption text-ink-muted">
                {LEVEL[x.level]} · {SOURCE[x.source] ?? x.source} · <time dateTime={x.done_at ?? x.created_at} suppressHydrationWarning>{ago(x.done_at ?? x.created_at)}</time>
              </span>
            </div>
            <p className="type-small break-words text-ink">{x.object_name ?? "Unnamed"}</p>
            {x.reason ? <p className="type-caption text-ink-muted">{x.reason}</p> : null}
            {x.status === "failed" && x.error ? <p className="type-caption text-danger">{x.error}</p> : null}
          </div>
          {x.undoable ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={pending}
              loading={busy === x.id}
              onClick={() => {
                setBusy(x.id);
                void go(() => undoChange(x.id)).finally(() => setBusy(null));
              }}
            >
              {busy === x.id ? null : <Undo2 aria-hidden size={14} strokeWidth={1.75} />} Undo
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
