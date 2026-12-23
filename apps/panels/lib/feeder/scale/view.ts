import type { ActionRow } from "./data";
import { addDays, budgetUnits, localDay, rateOf, verdict, windows, type Account, type Day, type Obj, type ScaleSettings, type Stats, type Verdict } from "./rules";

/**
 * What Scale's pages show, from the same numbers the rules use: totals, the 30-day trend, and the
 * campaign → ad set → ad tree with a verdict on each. Money is always LKR (settings.fx for other currencies).
 * Pure (no database), so it can be tested.
 */

export type Money = { spend: number; results: number; leads: number; msgs: number; cost: number | null; impressions: number; link_clicks: number; ctr: number | null };
const EMPTY: Money = { spend: 0, results: 0, leads: 0, msgs: 0, cost: null, impressions: 0, link_clicks: 0, ctr: null };

const inLkr = (s: Stats, rate: number): Money => ({
  spend: s.spend * rate, results: s.results, leads: s.leads, msgs: s.msgs, cost: s.cost === null ? null : s.cost * rate, impressions: s.impressions, link_clicks: s.link_clicks, ctr: s.ctr,
});
function add(a: Money, b: Money): Money {
  const spend = a.spend + b.spend, results = a.results + b.results, impressions = a.impressions + b.impressions, link_clicks = a.link_clicks + b.link_clicks;
  return { spend, results, leads: a.leads + b.leads, msgs: a.msgs + b.msgs, cost: results ? spend / results : null, impressions, link_clicks, ctr: impressions ? link_clicks / impressions : null };
}

type Input = { accounts: Account[]; objects: Obj[]; days: Day[] };
const tzOf = (accounts: Account[], id: string) => accounts.find((a) => a.account_id === id)?.timezone ?? "Asia/Colombo";
const curOf = (accounts: Account[], id: string) => accounts.find((a) => a.account_id === id)?.currency ?? "LKR";

export type Totals = { today: Money; y: Money; d7: Money; p7: Money; d30: Money };
/** All watched accounts together, each in its own days. */
export function totals(data: Input, s: ScaleSettings, now = new Date()): Totals {
  const out: Totals = { today: EMPTY, y: EMPTY, d7: EMPTY, p7: EMPTY, d30: EMPTY };
  const ids = new Set([...data.accounts.map((a) => a.account_id), ...data.days.map((d) => d.account_id)]);
  for (const id of ids) {
    const w = windows(data.days.filter((d) => d.account_id === id), localDay(now, tzOf(data.accounts, id)));
    const r = rateOf(s, curOf(data.accounts, id));
    for (const k of ["today", "y", "d7", "p7", "d30"] as const) out[k] = add(out[k], inLkr(w[k], r));
  }
  return out;
}

export type TrendDay = { day: string; spend: number; results: number; cost: number | null };
/** Day by day (LKR), the last n days up to today. */
export function trend(data: Input, s: ScaleSettings, now = new Date(), n = 30): TrendDay[] {
  const today = localDay(now, data.accounts[0]?.timezone ?? "Asia/Colombo");
  const by = new Map<string, { spend: number; results: number }>();
  for (const d of data.days) {
    const v = by.get(d.day) ?? { spend: 0, results: 0 };
    v.spend += (Number(d.spend) || 0) * rateOf(s, curOf(data.accounts, d.account_id));
    v.results += (Number(d.leads) || 0) + (Number(d.msgs) || 0);
    by.set(d.day, v);
  }
  return Array.from({ length: n }, (_, i) => {
    const day = addDays(today, i - n + 1);
    const v = by.get(day) ?? { spend: 0, results: 0 };
    return { day, spend: Math.round(v.spend), results: v.results, cost: v.results ? Math.round(v.spend / v.results) : null };
  });
}

export type Row = {
  id: string;
  level: Obj["level"];
  name: string;
  account_id: string;
  campaign_id: string | null;
  adset_id: string | null;
  status: string | null;
  /** Its own switch is on (Ads Manager's toggle). */
  on: boolean;
  /** On, and everything above it is on. */
  active: boolean;
  /** Daily budget (LKR) when this is what the budget rules change (an ad set's own, or a campaign budget). */
  budget: number | null;
  lifetime: boolean;
  today: Money;
  y: Money;
  d3: Money;
  d7: Money;
  p7: Money;
  d30: Money;
  freq: number | null;
  orders7: number;
  verdict: Verdict;
  skipped: boolean;
  thumb: string | null;
  body: string | null;
};
export type AdSetNode = { row: Row; ads: Row[] };
export type CampaignNode = { row: Row; adsets: AdSetNode[] };

/** The campaign → ad set → ad tree, busiest first, with what each one is doing. */
export function tree(data: Input, s: ScaleSettings, now = new Date(), orders: Map<string, { orders: number }> = new Map()): CampaignNode[] {
  const byId = new Map(data.objects.map((o) => [o.id, o]));
  const on = (o: Obj | undefined) => o?.effective_status === "ACTIVE";
  const live = (o: Obj) => on(o) && (o.level === "campaign" || on(byId.get(o.campaign_id ?? "")) || !byId.has(o.campaign_id ?? "")) && (o.level !== "ad" || on(byId.get(o.adset_id ?? "")) || !byId.has(o.adset_id ?? ""));
  const units = new Set(budgetUnits(data.objects).map((u) => u.id));
  const skip = new Set(s.skip);
  const rowsOf = (o: Obj) => data.days.filter((d) => (o.level === "ad" ? d.ad_id === o.id : o.level === "adset" ? d.adset_id === o.id : d.campaign_id === o.id));
  const adsOf = (o: Obj) => data.objects.filter((a) => a.level === "ad" && (o.level === "ad" ? a.id === o.id : o.level === "adset" ? a.adset_id === o.id : a.campaign_id === o.id));

  const row = (o: Obj): Row => {
    const w = windows(rowsOf(o), localDay(now, tzOf(data.accounts, o.account_id)));
    const r = rateOf(s, curOf(data.accounts, o.account_id));
    const ads = adsOf(o);
    const f = (o.level === "ad" ? [o] : ads.filter(live)).map((a) => Number(a.frequency_7d) || 0).filter((x) => x > 0);
    const ageH = o.created_time ? (now.getTime() - new Date(o.created_time).getTime()) / 3_600_000 : null;
    return {
      id: o.id, level: o.level, name: o.name ?? (o.level === "ad" ? "Ad" : o.level === "adset" ? "Ad set" : "Campaign"), account_id: o.account_id,
      campaign_id: o.campaign_id, adset_id: o.adset_id, status: o.effective_status ?? o.status, on: (o.status ?? o.effective_status) === "ACTIVE", active: live(o),
      budget: units.has(o.id) ? Math.round(Number(o.daily_budget) * r) : null, lifetime: Number(o.lifetime_budget) > 0,
      today: inLkr(w.today, r), y: inLkr(w.y, r), d3: inLkr(w.d3, r), d7: inLkr(w.d7, r), p7: inLkr(w.p7, r), d30: inLkr(w.d30, r),
      freq: f.length ? Math.max(...f) : null,
      orders7: ads.reduce((t, a) => t + (orders.get(a.id)?.orders ?? 0), 0),
      verdict: verdict(w, s.target / r, s, { active: live(o), ageH }),
      skipped: skip.has(o.campaign_id ?? "") || (o.level === "campaign" && skip.has(o.id)),
      thumb: o.thumbnail_url ?? null, body: o.body ?? null,
    };
  };
  // Worth showing: on now, or spent in the last 7 days.
  const shown = (r: Row) => r.active || r.d7.spend > 0;
  const bySpend = (a: { row: Row }, b: { row: Row }) => Number(b.row.active) - Number(a.row.active) || b.row.d7.spend - a.row.d7.spend;

  const camps = data.objects.filter((o) => o.level === "campaign");
  // Ad sets and ads whose campaign isn't stored (rare): under a stand-in.
  const known = new Set(camps.map((c) => c.id));
  const orphans = [...new Set(data.objects.filter((o) => o.level !== "campaign" && o.campaign_id && !known.has(o.campaign_id)).map((o) => o.campaign_id!))];
  const all: Obj[] = [...camps, ...orphans.map((id) => ({ id, account_id: data.objects.find((o) => o.campaign_id === id)!.account_id, level: "campaign" as const, campaign_id: id, adset_id: null, name: null, status: "ACTIVE", effective_status: "ACTIVE", daily_budget: null, lifetime_budget: null, frequency_7d: null, created_time: null }))];

  return all
    .map((c): CampaignNode => {
      const cRow = row(c);
      const adsets = data.objects
        .filter((o) => o.level === "adset" && o.campaign_id === c.id)
        .map((a): AdSetNode => ({ row: row(a), ads: data.objects.filter((x) => x.level === "ad" && x.adset_id === a.id).map(row).filter(shown).sort((x, y) => bySpend({ row: x }, { row: y })) }))
        .filter((n) => shown(n.row) || n.ads.length)
        .sort(bySpend);
      return { row: cRow, adsets };
    })
    .filter((n) => shown(n.row) || n.adsets.length)
    .sort(bySpend);
}

/** Every ad in the tree. */
export const adsIn = (t: CampaignNode[]) => t.flatMap((c) => c.adsets.flatMap((a) => a.ads));

/** The best ads (7 days), and the ones losing money. */
export function winnersAndLeaks(t: CampaignNode[], s: ScaleSettings) {
  const ads = adsIn(t).filter((a) => a.d7.spend > 0);
  const winners = ads.filter((a) => a.d7.results >= 3 && a.d7.cost !== null && a.d7.cost <= s.target).sort((a, b) => (a.d7.cost ?? 0) - (b.d7.cost ?? 0)).slice(0, 5);
  const leaks = ads.filter((a) => a.d7.spend >= 2 * s.target && (a.d7.cost === null || a.d7.cost > 1.5 * s.target)).sort((a, b) => b.d7.spend - a.d7.spend).slice(0, 5);
  // Money spent on results above the target (or with none): what tightening could save in a week.
  const waste = ads.reduce((t, a) => t + (a.d7.cost === null ? a.d7.spend : Math.max(0, a.d7.spend - a.d7.results * s.target)), 0);
  return { winners, leaks, waste: Math.round(waste) };
}

export type Period = "today" | "y" | "d7" | "d30";
export type BoardCampaign = { id: string; name: string; active: boolean; budget: number | null; verdict: Verdict; periods: Record<Period, Money> };
export type BoardAccount = {
  id: string;
  name: string;
  problem: string | null;
  last_sync_at: string | null;
  /** Not read in the last 2 hours. */
  stale: boolean;
  periods: Record<Period, Money>;
  /** Daily budgets of what is running now (LKR). */
  budget: number;
  running: number;
  /** Confirmed orders (Lead quality: Converted) from this account's leads, last 30 days; null = no order file uploaded yet. */
  orders: number | null;
  suggestions: { kind: string; object_name: string | null; reason: string | null }[];
  campaigns: BoardCampaign[];
};

/** One card per ad account: spend, leads and cost per lead for each period, what runs, its suggestions. */
export function accountBoard(
  data: Input & { actions: ActionRow[] },
  s: ScaleSettings,
  watched: { id: string; name: string | null; last_sync_at: string | null; sync_problem: string | null }[],
  now = new Date(),
  orders: Map<string, number> | null = null,
): BoardAccount[] {
  const t = tree(data, s, now);
  const open = data.actions.filter((a) => a.status === "suggested").sort((a, b) => b.score - a.score);
  const adAccount = new Map(data.objects.filter((o) => o.level === "ad").map((o) => [o.id, o.account_id]));
  const ordersBy = new Map<string, number>();
  for (const [ad, n] of orders ?? []) {
    const acc = adAccount.get(ad);
    if (acc) ordersBy.set(acc, (ordersBy.get(acc) ?? 0) + n);
  }
  return watched.map((w) => {
    const sub = { accounts: data.accounts, objects: data.objects.filter((o) => o.account_id === w.id), days: data.days.filter((d) => d.account_id === w.id) };
    const tot = totals(sub, s, now);
    const camps = t.filter((c) => c.row.account_id === w.id);
    let budget = 0;
    for (const c of camps) {
      if (c.row.active && c.row.budget) budget += c.row.budget;
      for (const a of c.adsets) if (a.row.active && a.row.budget) budget += a.row.budget;
    }
    return {
      id: w.id,
      name: w.name ?? `act_${w.id}`,
      problem: w.sync_problem,
      last_sync_at: w.last_sync_at,
      stale: !w.last_sync_at || now.getTime() - new Date(w.last_sync_at).getTime() > 2 * 3_600_000,
      periods: { today: tot.today, y: tot.y, d7: tot.d7, d30: tot.d30 },
      budget: Math.round(budget),
      running: camps.filter((c) => c.row.active).length,
      orders: orders ? (ordersBy.get(w.id) ?? 0) : null,
      suggestions: open.filter((a) => a.account_id === w.id).map((a) => ({ kind: a.kind, object_name: a.object_name, reason: a.reason })),
      campaigns: camps
        .filter((c) => c.row.active || c.row.d30.spend > 0)
        .sort((a, b) => Number(b.row.active) - Number(a.row.active) || b.row.d7.spend - a.row.d7.spend)
        .slice(0, 12)
        .map((c) => {
          const budgets = c.row.budget ?? c.adsets.reduce((sum, a) => sum + (a.row.active && a.row.budget ? a.row.budget : 0), 0);
          return { id: c.row.id, name: c.row.name, active: c.row.active, budget: budgets || null, verdict: c.row.verdict, periods: { today: c.row.today, y: c.row.y, d7: c.row.d7, d30: c.row.d30 } };
        }),
    };
  });
}

export const VERDICT: Record<Verdict, { label: string; tone: "success" | "neutral" | "warning" | "danger" | "brand" }> = {
  winner: { label: "Winner", tone: "success" },
  ok: { label: "Fine", tone: "neutral" },
  losing: { label: "Over target", tone: "warning" },
  bad: { label: "Losing money", tone: "danger" },
  learning: { label: "Learning", tone: "brand" },
  no_data: { label: "Too early", tone: "neutral" },
  paused: { label: "Off", tone: "neutral" },
};

/** A suggestion / change row for the pages: will the clock apply it by itself, can it be undone. */
export function toItem(a: ActionRow, s: ScaleSettings, enabled: boolean) {
  const optIn = a.rule === "quiet" || a.rule === "stop_loss";
  const byMode = s.mode === "auto" && ((a.kind === "budget_up" && s.auto.budget_up) || (a.kind === "budget_down" && s.auto.budget_down) || (a.kind === "pause" && s.auto.pause) || (a.kind === "duplicate" && s.auto.duplicate));
  const copied = /^\d{5,25}$/.test(String(a.result?.adset_id ?? ""));
  return {
    id: a.id, kind: a.kind, rule: a.rule, level: a.level, object_name: a.object_name, reason: a.reason, status: a.status, source: a.source, error: a.error,
    created_at: a.created_at, done_at: a.done_at,
    auto: a.status === "suggested" && enabled && a.source === "rule" && (optIn || byMode),
    undoable: a.status === "done" && a.kind !== "fatigue" && (a.kind !== "duplicate" || copied),
  };
}
