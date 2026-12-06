"use client";

import { Badge, Button } from "@retexia/ui";
import { ConfirmDialog } from "@retexia/ui/admin";
import { Copy } from "lucide-react";
import { useState } from "react";
import { duplicateAd } from "@/app/feeder/(app)/scale/actions";
import { useAct } from "@/components/feeder/auto-comment/shared";
import { n, pct, rs } from "./labels";

/** What a top ad row needs (from learn.ts TopAd; plain data). */
export type TopRow = {
  id: string;
  rank: number;
  name: string;
  account: string | null;
  product: string | null;
  thumb: string | null;
  format: string | null;
  active: boolean;
  status: string | null;
  results: number;
  spend: number;
  cost: number | null;
  ctr: number | null;
  orders: number;
  under: boolean;
};

const FORMAT: Record<string, string> = { video: "Video", image: "Photo", carousel: "Carousel" };

/** The overall winners of all ad accounts, with Duplicate on each. */
export function TopTable({ rows, showOrders }: { rows: TopRow[]; showOrders: boolean }) {
  const { pending, go } = useAct();
  const [ask, setAsk] = useState<TopRow | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const canCopy = (r: TopRow) => r.status !== null && r.status !== "DELETED" && r.status !== "ARCHIVED";
  return (
    <>
      <div className="-mx-6 overflow-x-auto px-6">
        <table className="w-full min-w-[760px] border-collapse type-small">
          <thead>
            <tr className="text-left type-caption text-ink-muted">
              <th className="w-10 py-2 pl-2 pr-2 font-normal">#</th>
              <th className="px-3 py-2 font-normal">Ad</th>
              <th className="px-3 py-2 text-right font-normal">Results</th>
              <th className="px-3 py-2 text-right font-normal">Each</th>
              <th className="px-3 py-2 text-right font-normal">Spent</th>
              <th className="px-3 py-2 text-right font-normal">Clicks</th>
              {showOrders ? <th className="px-3 py-2 text-right font-normal">Orders</th> : null}
              <th className="py-2 pr-2 font-normal"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <td className="py-2.5 pl-2 pr-2 type-label tabular-nums text-ink-muted">{r.rank}</td>
                <td className="px-3 py-2.5">
                  <div className="flex min-w-[240px] items-center gap-3">
                    {r.thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.thumb} alt="" className="size-10 shrink-0 rounded-sm object-cover" loading="lazy" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="size-10 shrink-0 rounded-sm bg-surface-sunk" aria-hidden />
                    )}
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate type-label text-ink" title={r.name}>{r.name}</span>
                      <span className="flex flex-wrap items-center gap-1.5 type-caption text-ink-muted">
                        {[r.product, r.account, r.format ? FORMAT[r.format] : null].filter(Boolean).join(" · ")}
                        {r.active ? <Badge tone="success">Running</Badge> : <Badge tone="neutral">Off</Badge>}
                        {!r.under ? <Badge tone="warning">Over target</Badge> : null}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{n(r.results)}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums"><span className="type-label">{rs(r.cost)}</span></td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{rs(r.spend)}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{pct(r.ctr)}</td>
                {showOrders ? <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{r.orders ? n(r.orders) : "–"}</td> : null}
                <td className="py-2.5 pl-2 pr-2 text-right">
                  {canCopy(r) ? (
                    <Button size="sm" variant="secondary" disabled={pending} loading={busy === r.id} onClick={() => setAsk(r)}>
                      {busy === r.id ? null : <Copy aria-hidden size={14} strokeWidth={1.75} />} Duplicate
                    </Button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={ask !== null}
        onOpenChange={(o) => (o ? null : setAsk(null))}
        title="Duplicate this ad into a new ad set?"
        description="Facebook gets a copy of its ad set (same audience and budget) with only this ad in it, switched on. It spends its own budget, so your daily spend goes up by that much. Undo is on the Suggestions tab."
        confirmLabel="Duplicate"
        onConfirm={() => {
          const r = ask;
          setAsk(null);
          if (!r) return;
          setBusy(r.id);
          void go(() => duplicateAd(r.id)).finally(() => setBusy(null));
        }}
      />
    </>
  );
}
