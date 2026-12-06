"use client";

import { Badge, Button, Dialog, DropdownMenu, Field, Input, type MenuItem } from "@retexia/ui";
import { ConfirmDialog } from "@retexia/ui/admin";
import { ChevronRight, MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { duplicateAd, setBudget, setStatus, skipCampaign } from "@/app/feeder/(app)/scale/actions";
import { useAct } from "@/components/feeder/auto-comment/shared";
import { VERDICT, type CampaignNode, type Row } from "@/lib/feeder/scale/view";
import { LEVEL, n, pct, rs } from "./labels";

export type Outlook = Record<string, { label: "likely_winner" | "either" | "likely_costly"; p: number; because: string }>;
const OUTLOOK = { likely_winner: "Likely winner", either: "Could go either way", likely_costly: "Likely costly" } as const;

type Ask = { kind: "budget"; row: Row } | { kind: "pause" | "resume" | "duplicate"; row: Row } | null;

/** Campaign → ad set → ad, last 7 days, with what Scale thinks of each and the buttons to act. */
export function AdsTable({ tree, showOrders, outlook = {} }: { tree: CampaignNode[]; showOrders: boolean; outlook?: Outlook }) {
  const { pending, go } = useAct();
  const [closed, setClosed] = useState<Set<string>>(() => new Set(tree.filter((c) => !c.row.active).map((c) => c.row.id)));
  const [ask, setAsk] = useState<Ask>(null);
  const [value, setValue] = useState("");
  const toggle = (id: string) => setClosed((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  const menu = (r: Row): MenuItem[] => [
    ...(r.budget !== null ? [{ type: "button" as const, label: "Change daily budget", onSelect: () => { setValue(String(r.budget)); setAsk({ kind: "budget", row: r }); } }] : []),
    r.on
      ? { type: "button" as const, label: `Pause this ${LEVEL[r.level].toLowerCase()}`, danger: true, onSelect: () => setAsk({ kind: "pause", row: r }) }
      : { type: "button" as const, label: `Switch this ${LEVEL[r.level].toLowerCase()} on`, onSelect: () => setAsk({ kind: "resume", row: r }) },
    ...(r.level === "ad" ? [{ type: "button" as const, label: "Duplicate into a new ad set", onSelect: () => setAsk({ kind: "duplicate", row: r }) }] : []),
    ...(r.level === "campaign"
      ? [{ type: "separator" as const }, { type: "button" as const, label: r.skipped ? "Let Scale look after it again" : "Scale leaves this campaign alone", onSelect: () => void go(() => skipCampaign(r.id, !r.skipped)) }]
      : []),
  ];

  const cols = showOrders ? 10 : 9;
  const line = (r: Row, depth: 0 | 1 | 2, open?: boolean, kids?: number) => {
    const v = VERDICT[r.verdict];
    return (
      <tr key={`${r.level}-${r.id}`} className={`border-t border-line ${depth === 0 ? "bg-surface-sunk/60" : ""} ${!r.active ? "text-ink-muted" : ""}`}>
        <td className="py-2.5 pr-3" style={{ paddingLeft: `${8 + depth * 20}px` }}>
          <div className="flex min-w-[220px] items-center gap-2">
            {kids !== undefined ? (
              <button type="button" onClick={() => toggle(r.id)} aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} what's inside ${r.name}`} className="rounded-sm p-0.5 text-ink-muted hover:text-ink focus-visible:focus-ring">
                <ChevronRight aria-hidden size={16} strokeWidth={1.75} className={`transition-transform ${open ? "rotate-90" : ""}`} />
              </button>
            ) : (
              <span className="w-5 shrink-0" />
            )}
            {r.level === "ad" && r.thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.thumb} alt="" className="size-8 shrink-0 rounded-sm object-cover" loading="lazy" referrerPolicy="no-referrer" />
            ) : null}
            <div className="flex min-w-0 flex-col">
              <span className={`truncate ${depth === 0 ? "type-label text-ink" : "type-small text-ink"}`} title={r.name}>{r.name}</span>
              <span className="flex flex-wrap items-center gap-1.5 type-caption text-ink-muted">
                {LEVEL[r.level]}
                {kids ? ` · ${kids}` : ""}
                {r.skipped ? " · left alone" : ""}
              </span>
            </div>
          </div>
        </td>
        <td className="px-3 py-2.5">
          <Badge tone={v.tone}>{v.label}</Badge>
          {r.level === "ad" && outlook[r.id] ? (
            <span className={`mt-1 block whitespace-nowrap type-caption ${outlook[r.id]!.label === "likely_winner" ? "text-success" : outlook[r.id]!.label === "likely_costly" ? "text-danger" : "text-ink-muted"}`} title={outlook[r.id]!.because}>
              {OUTLOOK[outlook[r.id]!.label]} · {outlook[r.id]!.p}%
            </span>
          ) : null}
        </td>
        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{r.budget !== null ? rs(r.budget) : r.lifetime ? "Lifetime" : ""}</td>
        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{rs(r.d7.spend)}</td>
        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{n(r.d7.results)}</td>
        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
          <span className="type-label">{r.d7.cost !== null ? rs(r.d7.cost) : r.d7.spend ? "None" : "–"}</span>
        </td>
        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{r.y.cost !== null ? rs(r.y.cost) : r.y.spend ? "None" : "–"}</td>
        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{pct(r.d7.ctr)}{r.freq ? <span className="block type-caption text-ink-muted">seen {r.freq.toFixed(1)}×</span> : null}</td>
        {showOrders ? <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{r.orders7 ? n(r.orders7) : "–"}{r.orders7 && r.d7.spend ? <span className="block type-caption text-ink-muted">{rs(r.d7.spend / r.orders7)} each</span> : null}</td> : null}
        <td className="py-2.5 pl-2 pr-2 text-right">
          <DropdownMenu trigger={<MoreHorizontal aria-hidden size={16} strokeWidth={1.75} />} triggerLabel={`Actions for ${r.name}`} items={menu(r)} triggerClassName="rounded-full p-1.5 text-ink-muted hover:bg-surface-sunk hover:text-ink" />
        </td>
      </tr>
    );
  };

  const budgetNum = Number(value);
  const before = ask?.kind === "budget" ? ask.row.budget ?? 0 : 0;
  return (
    <>
      <div className="-mx-6 overflow-x-auto px-6">
        <table className="w-full min-w-[900px] border-collapse type-small">
          <thead>
            <tr className="text-left type-caption text-ink-muted">
              <th className="py-2 pl-2 pr-3 font-normal">Name</th>
              <th className="px-3 py-2 font-normal">Scale says</th>
              <th className="px-3 py-2 text-right font-normal">Budget a day</th>
              <th className="px-3 py-2 text-right font-normal">Spent, 7 days</th>
              <th className="px-3 py-2 text-right font-normal">Results</th>
              <th className="px-3 py-2 text-right font-normal">Each, 7 days</th>
              <th className="px-3 py-2 text-right font-normal">Each, yesterday</th>
              <th className="px-3 py-2 text-right font-normal">Clicks</th>
              {showOrders ? <th className="px-3 py-2 text-right font-normal">Orders</th> : null}
              <th className="py-2 pr-2 font-normal"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {tree.map((c) => {
              const cOpen = !closed.has(c.row.id);
              return [
                line(c.row, 0, cOpen, c.adsets.length),
                ...(cOpen
                  ? c.adsets.flatMap((a) => {
                      const aOpen = !closed.has(a.row.id);
                      return [line(a.row, 1, aOpen, a.ads.length), ...(aOpen ? a.ads.map((ad) => line(ad, 2)) : [])];
                    })
                  : []),
              ];
            })}
            {!tree.length ? (
              <tr>
                <td colSpan={cols} className="py-10 text-center text-ink-muted">No campaigns running or spending in the last 7 days.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <Dialog
        open={ask?.kind === "budget"}
        onOpenChange={(o) => (o ? null : setAsk(null))}
        title="Daily budget"
        description={ask?.row.name}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAsk(null)}>Cancel</Button>
            <Button
              disabled={pending || !(budgetNum >= 1) || budgetNum === before}
              loading={pending}
              onClick={() => {
                const r = ask?.row;
                if (!r) return;
                void go(() => setBudget(r.id, budgetNum)).then((res) => (res.ok ? setAsk(null) : null));
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Rupees a day" required hint={`Now ${rs(before)}. Facebook does best with changes of 20% or less at a time; bigger jumps can restart its learning.`}>
            <Input type="number" inputMode="numeric" min={1} step={50} value={value} onChange={(e) => setValue(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {[-20, -10, 10, 20].map((p) => (
              <Button key={p} size="sm" variant="secondary" onClick={() => setValue(String(Math.round((before * (100 + p)) / 100)))}>
                {p > 0 ? "+" : ""}{p}%
              </Button>
            ))}
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={ask !== null && ask.kind !== "budget"}
        onOpenChange={(o) => (o ? null : setAsk(null))}
        danger={ask?.kind === "pause"}
        title={ask?.kind === "duplicate" ? "Duplicate this ad into a new ad set?" : ask?.kind === "pause" ? `Pause this ${ask ? LEVEL[ask.row.level].toLowerCase() : ""}?` : `Switch this ${ask ? LEVEL[ask.row.level].toLowerCase() : ""} on?`}
        description={
          ask?.kind === "duplicate"
            ? "Facebook gets a copy of its ad set (same audience and budget) with only this ad in it, switched on. It spends its own budget."
            : ask?.kind === "pause"
              ? "It stops spending straight away. Undo is on the Suggestions tab."
              : "It starts spending again straight away."
        }
        confirmLabel={ask?.kind === "duplicate" ? "Duplicate" : ask?.kind === "pause" ? "Pause" : "Switch on"}
        onConfirm={() => {
          const a = ask;
          setAsk(null);
          if (!a || a.kind === "budget") return;
          void go(() => (a.kind === "duplicate" ? duplicateAd(a.row.id) : setStatus(a.row.id, a.kind === "resume")));
        }}
      />
    </>
  );
}
