"use client";

import { Badge, Button } from "@retexia/ui";
import { ChevronDown, ChevronUp, CircleAlert } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { ago } from "@/components/feeder/auto-comment/shared";
import type { BoardAccount, Money, Period } from "@/lib/feeder/scale/view";
import { KIND, n, rs } from "./labels";

const PERIODS: { id: Period; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "y", label: "Yesterday" },
  { id: "d7", label: "Last 7 days" },
  { id: "d30", label: "Last 30 days" },
];
type SortKey = "spend" | "leads" | "cost" | "orders";
const VERDICT: Record<string, { label: string; tone: "success" | "neutral" | "warning" | "danger" | "brand" }> = {
  winner: { label: "Winner", tone: "success" },
  ok: { label: "Fine", tone: "neutral" },
  losing: { label: "Over target", tone: "warning" },
  bad: { label: "Losing money", tone: "danger" },
  learning: { label: "Learning", tone: "brand" },
  no_data: { label: "Too early", tone: "neutral" },
  paused: { label: "Off", tone: "neutral" },
};

/** Cost per lead coloured against the target: under it green, up to 30% over amber, more red. */
function Cost({ m, target }: { m: Money; target: number }) {
  if (m.cost === null) return <span className={m.spend >= target ? "text-danger" : "text-ink-muted"}>{m.spend ? "No leads" : "–"}</span>;
  const tone = m.cost <= target ? "text-success" : m.cost <= target * 1.3 ? "text-warning" : "text-danger";
  return <span className={`type-label ${tone}`}>{rs(m.cost)}</span>;
}

const sum = (list: Money[]): Money => {
  const spend = list.reduce((t, m) => t + m.spend, 0);
  const results = list.reduce((t, m) => t + m.results, 0);
  const impressions = list.reduce((t, m) => t + m.impressions, 0);
  const link_clicks = list.reduce((t, m) => t + m.link_clicks, 0);
  return { spend, results, leads: results, msgs: 0, cost: results ? spend / results : null, impressions, link_clicks, ctr: impressions ? link_clicks / impressions : null };
};

/**
 * Every ad account side by side for the chosen period: spend, leads, cost per lead, confirmed orders,
 * today's budgets, what runs. Press an account for its campaigns and suggestions.
 */
export function AccountsBoard({ accounts, target, hasOrders }: { accounts: BoardAccount[]; target: number; hasOrders: boolean }) {
  const [period, setPeriod] = useState<Period>("d7");
  const [open, setOpen] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "spend", desc: true });

  const rows = useMemo(() => {
    const val = (a: BoardAccount) => {
      const m = a.periods[period];
      return sort.key === "spend" ? m.spend : sort.key === "leads" ? m.results : sort.key === "orders" ? (a.orders ?? -1) : (m.cost ?? Number.POSITIVE_INFINITY);
    };
    return [...accounts].sort((a, b) => (sort.desc ? val(b) - val(a) : val(a) - val(b)));
  }, [accounts, period, sort]);
  const total = sum(accounts.map((a) => a.periods[period]));
  const totalOrders = accounts.reduce((t, a) => t + (a.orders ?? 0), 0);

  const head = (key: SortKey, label: string) => (
    <th scope="col" className="px-3 py-2 text-right font-normal" aria-sort={sort.key === key ? (sort.desc ? "descending" : "ascending") : "none"}>
      <button
        type="button"
        onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "cost" }))}
        className="inline-flex items-center gap-1 rounded-sm transition-hover hover:text-ink focus-visible:focus-ring"
      >
        {label}
        {sort.key === key ? sort.desc ? <ChevronDown aria-hidden size={12} /> : <ChevronUp aria-hidden size={12} /> : null}
      </button>
    </th>
  );

  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Period" className="flex w-fit flex-wrap gap-1 rounded-full border border-line bg-surface-sunk p-1">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={period === p.id}
            onClick={() => setPeriod(p.id)}
            className={`rounded-full px-3 py-1 type-caption transition-hover focus-visible:focus-ring ${period === p.id ? "bg-surface-raised text-ink shadow-soft" : "text-ink-muted hover:text-ink"}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse type-small">
          <thead className="type-caption text-ink-muted">
            <tr className="border-b border-line">
              <th scope="col" className="px-3 py-2 text-left font-normal">Ad account</th>
              {head("spend", "Spend")}
              {head("leads", "Leads")}
              {head("cost", "Cost per lead")}
              {hasOrders ? head("orders", "Orders (30 days)") : null}
              <th scope="col" className="px-3 py-2 text-right font-normal">Budget a day</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">Running</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">Suggestions</th>
              <th scope="col" className="w-8 px-3 py-2"><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const m = a.periods[period];
              const isOpen = open === a.id;
              const stale = a.stale;
              return (
                <Fragment key={a.id}>
                  <tr
                    className={`cursor-pointer border-b border-line transition-hover hover:bg-surface-sunk ${isOpen ? "bg-surface-sunk" : ""}`}
                    onClick={() => setOpen(isOpen ? null : a.id)}
                  >
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpen(isOpen ? null : a.id);
                        }}
                        className="flex flex-col items-start gap-0.5 rounded-sm text-left focus-visible:focus-ring"
                      >
                        <span className="type-label text-ink">{a.name}</span>
                        <span className={`inline-flex items-center gap-1 type-caption ${a.problem || stale ? "text-warning" : "text-ink-muted"}`} suppressHydrationWarning>
                          {a.problem ? <CircleAlert aria-hidden size={12} /> : null}
                          {a.problem ? a.problem : `Read ${ago(a.last_sync_at)}`}
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-ink">{m.spend ? rs(m.spend) : "–"}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-ink">{n(m.results)}</td>
                    <td className="px-3 py-3 text-right tabular-nums"><Cost m={m} target={target} /></td>
                    {hasOrders ? (
                      <td className="px-3 py-3 text-right tabular-nums text-ink">
                        {a.orders ?? 0}
                        {a.orders ? <span className="block type-caption text-ink-muted">{rs(a.periods.d30.spend / a.orders)} an order</span> : null}
                      </td>
                    ) : null}
                    <td className="px-3 py-3 text-right tabular-nums text-ink">{a.budget ? rs(a.budget) : "–"}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-ink">{a.running ? `${a.running} campaign${a.running === 1 ? "" : "s"}` : "Nothing on"}</td>
                    <td className="px-3 py-3 text-right">{a.suggestions.length ? <Badge tone="brand">{a.suggestions.length}</Badge> : <span className="text-ink-muted">–</span>}</td>
                    <td className="px-3 py-3 text-right text-ink-muted">{isOpen ? <ChevronUp aria-hidden size={16} /> : <ChevronDown aria-hidden size={16} />}</td>
                  </tr>
                  {isOpen ? (
                    <tr className="border-b border-line bg-surface-sunk">
                      <td colSpan={hasOrders ? 9 : 8} className="px-3 pb-4 pt-1">
                        <AccountDetail a={a} period={period} target={target} />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
            {accounts.length > 1 ? (
              <tr className="type-label">
                <td className="px-3 py-3 text-ink">All accounts</td>
                <td className="px-3 py-3 text-right tabular-nums text-ink">{total.spend ? rs(total.spend) : "–"}</td>
                <td className="px-3 py-3 text-right tabular-nums text-ink">{n(total.results)}</td>
                <td className="px-3 py-3 text-right tabular-nums"><Cost m={total} target={target} /></td>
                {hasOrders ? <td className="px-3 py-3 text-right tabular-nums text-ink">{totalOrders}</td> : null}
                <td className="px-3 py-3 text-right tabular-nums text-ink">{rs(accounts.reduce((t, a) => t + a.budget, 0))}</td>
                <td className="px-3 py-3 text-right tabular-nums text-ink">{accounts.reduce((t, a) => t + a.running, 0)}</td>
                <td className="px-3 py-3 text-right tabular-nums text-ink">{accounts.reduce((t, a) => t + a.suggestions.length, 0) || "–"}</td>
                <td />
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {!hasOrders ? (
        <p className="type-caption text-ink-muted">
          Orders per account show here once you upload your order file in <a href="/scale/quality" className="text-link">Lead quality</a>.
        </p>
      ) : null}
    </div>
  );
}

function AccountDetail({ a, period, target }: { a: BoardAccount; period: Period; target: number }) {
  const label = PERIODS.find((p) => p.id === period)!.label.toLowerCase();
  return (
    <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <div className="flex flex-col gap-2">
        <h3 className="type-label text-ink">Campaigns, {label}</h3>
        {a.campaigns.length ? (
          <ul className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface-raised">
            {a.campaigns.map((c) => {
              const m = c.periods[period];
              const v = VERDICT[c.verdict] ?? VERDICT.ok!;
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate type-small text-ink">{c.name}</span>
                    <span className="type-caption text-ink-muted">
                      {c.budget ? `${rs(c.budget)} a day` : c.active ? "No daily budget" : "Off"} · {m.spend ? `${rs(m.spend)} spent` : "no spend"} · {m.results} lead{m.results === 1 ? "" : "s"}
                    </span>
                  </div>
                  <span className="flex shrink-0 items-center gap-2 tabular-nums">
                    <Badge tone={v.tone}>{v.label}</Badge>
                    <Cost m={m} target={target} />
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="type-small text-ink-muted">No lead campaign ran in the last 30 days.</p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="type-label text-ink">Suggestions</h3>
        {a.suggestions.length ? (
          <ul className="flex flex-col gap-2">
            {a.suggestions.slice(0, 4).map((x, i) => (
              <li key={i} className="flex flex-col gap-1 rounded-md border border-line bg-surface-raised px-3 py-2">
                <span className="flex items-center gap-2">
                  <Badge tone={KIND[x.kind as keyof typeof KIND]?.tone ?? "neutral"}>{KIND[x.kind as keyof typeof KIND]?.label ?? x.kind}</Badge>
                  <span className="truncate type-small text-ink">{x.object_name ?? "An ad"}</span>
                </span>
                {x.reason ? <span className="type-caption text-ink-muted">{x.reason}</span> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="type-small text-ink-muted">Nothing to change on this account right now.</p>
        )}
        {a.suggestions.length ? (
          <Button size="sm" variant="secondary" href="/scale/suggestions" className="self-start">
            {a.suggestions.length > 4 ? `All ${a.suggestions.length} suggestions` : "Apply on Suggestions"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
