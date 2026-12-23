import "server-only";

import { redirect } from "next/navigation";
import { getFeeder, requireFeederPage } from "../access";
import { feederDb } from "../db";
import { lfDb } from "../lingo-feeder/db";
import type { Product } from "./learn";
import { addDays, channels, localDay, onlyChannel, readSettings, type Account, type Channel, type Day, type HourRow, type Obj, type PastAction, type ScaleSettings, type SegmentRow } from "./rules";

export const SCALE_SLUG = "scale";

/** For Scale pages: signed in, and Scale is on the account (on its own or in All tools). */
export async function requireScalePage(path = "/scale") {
  const feeder = await requireFeederPage(path);
  if (!feeder.packages.some((p) => p.slug === SCALE_SLUG && p.owned)) redirect("/");
  return feeder;
}

/** For server actions: the seller (or the seller a Retexia admin opened in support mode). */
export async function scaleUser() {
  const feeder = await getFeeder();
  if (!feeder || !feeder.packages.some((p) => p.slug === SCALE_SLUG && p.owned)) return null;
  return feeder.user;
}

export type AccountOption = { id: string; name: string | null; currency: string; timezone: string; problem: string | null; via: "token" | "partner"; preferred: boolean };

/** Ad accounts Scale can read: the seller's own portfolio (Connections), or the one shared with Retexia. */
export async function availableAccounts(userId: string): Promise<AccountOption[]> {
  const db = feederDb();
  const [{ data: conn }, { data: assets }, { data: acc }] = await Promise.all([
    db.from("meta_connections").select("status").eq("user_id", userId).maybeSingle(),
    db.from("meta_assets").select("asset_id, name, info, status, problem, for_autopublish, is_default").eq("user_id", userId).eq("kind", "ad_account").neq("status", "gone"),
    db.from("ad_accounts").select("meta_ad_account_id, meta_status, meta_info, currency, timezone").eq("user_id", userId).maybeSingle(),
  ]);
  if (conn) {
    return (assets ?? []).map((a) => {
      const info = (a.info ?? {}) as { currency?: string | null; timezone?: string | null };
      return {
        id: String(a.asset_id),
        name: (a.name as string | null) ?? null,
        currency: info.currency && /^[A-Z]{3}$/.test(info.currency) ? info.currency : "LKR",
        timezone: info.timezone || "Asia/Colombo",
        problem: a.status === "ok" ? null : ((a.problem as string | null) ?? "Not ready"),
        via: "token" as const,
        preferred: Boolean(a.for_autopublish || a.is_default),
      };
    });
  }
  if (acc?.meta_ad_account_id) {
    const info = (acc.meta_info ?? {}) as { account_name?: string };
    return [{
      id: String(acc.meta_ad_account_id),
      name: info.account_name ?? null,
      currency: (acc.currency as string) || "LKR",
      timezone: (acc.timezone as string) || "Asia/Colombo",
      problem: acc.meta_status === "connected" ? null : "Waiting for Retexia to confirm access (Connections).",
      via: "partner",
      preferred: true,
    }];
  }
  return [];
}

/** The accounts Scale watches: the ones ticked in Scale's settings, else the ones ticked for Autopublish. */
export function pickAccounts(all: AccountOption[], s: ScaleSettings) {
  const ok = all.filter((a) => !a.problem);
  if (s.accounts.length) return ok.filter((a) => s.accounts.includes(a.id));
  const pref = ok.filter((a) => a.preferred);
  return pref.length ? pref : ok.slice(0, 1);
}

export type ScaleState = {
  enabled: boolean;
  saved: boolean;
  settings: ScaleSettings;
  last_run_at: string | null;
  problem: string | null;
  available: AccountOption[];
  watched: (AccountOption & { last_sync_at: string | null; last_deep_at: string | null; sync_problem: string | null })[];
};

export async function getScaleState(userId: string): Promise<ScaleState> {
  const db = feederDb();
  const [{ data: row }, available, { data: accs }] = await Promise.all([
    db.from("scale_settings").select("*").eq("user_id", userId).maybeSingle(),
    availableAccounts(userId),
    db.from("scale_accounts").select("*").eq("user_id", userId),
  ]);
  const settings = readSettings(row?.settings);
  const byId = new Map((accs ?? []).map((a) => [String(a.account_id), a]));
  return {
    enabled: Boolean(row?.enabled),
    saved: Boolean(row),
    settings,
    last_run_at: (row?.last_run_at as string | null) ?? null,
    problem: (row?.problem as string | null) ?? null,
    available,
    watched: pickAccounts(available, settings).map((a) => {
      const r = byId.get(a.id);
      return {
        ...a,
        // Facebook's own currency / time zone (read on every sync) win over Connections' copy.
        currency: (r?.currency as string | undefined) ?? a.currency,
        timezone: (r?.timezone as string | undefined) ?? a.timezone,
        last_sync_at: (r?.last_sync_at as string | null) ?? null,
        last_deep_at: (r?.last_deep_at as string | null) ?? null,
        sync_problem: (r?.problem as string | null) ?? null,
      };
    }),
  };
}

export type ActionRow = {
  id: string;
  account_id: string;
  object_id: string;
  level: Obj["level"];
  object_name: string | null;
  kind: PastAction["kind"];
  rule: string;
  reason: string | null;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  result: Record<string, unknown>;
  status: "suggested" | "running" | "done" | "failed" | "dismissed" | "expired" | "undone";
  source: "rule" | "auto" | "seller" | "undo";
  score: number;
  error: string | null;
  undo_of: string | null;
  created_at: string;
  decided_at: string | null;
  done_at: string | null;
};

const num = (v: unknown) => Number(v) || 0;
const toObj = (r: Record<string, unknown>): Obj => ({
  id: String(r.id), account_id: String(r.account_id), level: r.level as Obj["level"], campaign_id: (r.campaign_id as string | null) ?? null, adset_id: (r.adset_id as string | null) ?? null,
  name: (r.name as string | null) ?? null, status: (r.status as string | null) ?? null, effective_status: (r.effective_status as string | null) ?? null, objective: (r.objective as string | null) ?? null,
  daily_budget: r.daily_budget === null ? null : num(r.daily_budget), lifetime_budget: r.lifetime_budget === null ? null : num(r.lifetime_budget),
  frequency_7d: r.frequency_7d === null ? null : num(r.frequency_7d), created_time: (r.created_time as string | null) ?? null,
  thumbnail_url: (r.thumbnail_url as string | null) ?? null, body: (r.body as string | null) ?? null, title: (r.title as string | null) ?? null,
  format: (r.format as string | null | undefined) ?? null,
});
const toDay = (r: Record<string, unknown>): Day => ({
  account_id: String(r.account_id), ad_id: String(r.ad_id), adset_id: (r.adset_id as string | null) ?? null, campaign_id: (r.campaign_id as string | null) ?? null, day: String(r.day),
  spend: num(r.spend), impressions: num(r.impressions), reach: num(r.reach), clicks: num(r.clicks), link_clicks: num(r.link_clicks), leads: num(r.leads), msgs: num(r.msgs),
});

/** Reads all rows of a query page by page (PostgREST returns at most 1,000 at a time). */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>, max = 20_000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error(`scale data: ${(error as { message?: string }).message ?? "read failed"}`);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/**
 * objects / days: lead campaigns only, counting leads only (onlyChannel); WhatsApp chat campaigns are
 * coming soon. allObjects: every campaign, ad set and ad (pauses that end by themselves resume on any).
 * channels: each campaign's channel, for history read separately (leadsOnly).
 */
export type ScaleData = { accounts: Account[]; objects: Obj[]; days: Day[]; actions: ActionRow[]; allObjects: Obj[]; channels: Map<string, Channel> };

/** History days (loadHistory) cut the same way as loadScaleData's: lead campaigns, leads only. */
export const leadsOnly = (days: Day[], data: Pick<ScaleData, "channels">) => onlyChannel({ objects: [], days }, "leads", data.channels).days;

/** What the rules and the pages need: the watched accounts' objects, the last 35 days, the last 14 days of actions. */
export async function loadScaleData(userId: string, accountIds: string[], now = new Date()): Promise<ScaleData> {
  const db = feederDb();
  if (!accountIds.length) return { accounts: [], objects: [], days: [], actions: [], allObjects: [], channels: new Map() };
  const { data: accs } = await db.from("scale_accounts").select("account_id, name, currency, timezone").eq("user_id", userId).in("account_id", accountIds);
  const accounts: Account[] = (accs ?? []).map((a) => ({ account_id: String(a.account_id), name: (a.name as string | null) ?? null, currency: String(a.currency), timezone: String(a.timezone) }));
  const since = addDays(localDay(now, accounts[0]?.timezone ?? "Asia/Colombo"), -36);
  const [objects, days, actions] = await Promise.all([
    all<Record<string, unknown>>((f, t) => db.from("scale_objects").select("*").eq("user_id", userId).in("account_id", accountIds).order("id").range(f, t)),
    all<Record<string, unknown>>((f, t) => db.from("scale_daily").select("account_id, ad_id, adset_id, campaign_id, day, spend, impressions, reach, clicks, link_clicks, leads, msgs").eq("user_id", userId).in("account_id", accountIds).gte("day", since).order("day").order("ad_id").range(f, t)),
    all<ActionRow>((f, t) => db.from("scale_actions").select("*").eq("user_id", userId).gte("created_at", new Date(now.getTime() - 14 * 86_400_000).toISOString()).order("created_at", { ascending: false }).range(f, t), 5000),
  ]);
  const allObjects = objects.map(toObj);
  const allDays = days.map(toDay);
  const map = channels(allObjects, allDays);
  const leads = onlyChannel({ objects: allObjects, days: allDays }, "leads", map);
  return { accounts, objects: leads.objects, days: leads.days, actions, allObjects, channels: map };
}

/** For learning: the watched accounts' stored days, up to `days` back (HISTORY_DAYS + a few). */
export async function loadHistory(userId: string, accountIds: string[], days = 95): Promise<Day[]> {
  if (!accountIds.length) return [];
  const db = feederDb();
  const since = addDays(localDay(new Date(), "Asia/Colombo"), -days);
  const rows = await all<Record<string, unknown>>(
    (f, t) => db.from("scale_daily").select("account_id, ad_id, adset_id, campaign_id, day, spend, impressions, reach, clicks, link_clicks, leads, msgs").eq("user_id", userId).in("account_id", accountIds).gte("day", since).order("day").order("ad_id").range(f, t),
    40_000,
  );
  return rows.map(toDay);
}

/**
 * The seller's products (names and other names, to match ads by their names), and the ads
 * Autopublish launched for each product (sure matches).
 */
export async function loadProducts(userId: string): Promise<{ products: Product[]; links: Map<string, number> }> {
  const db = feederDb();
  const [{ data: mine }, { data: launches }] = await Promise.all([
    db.from("customer_products").select("product_id, form_names, products(product_name, aliases)").eq("user_id", userId),
    db.from("ad_launches").select("ref, product_id").eq("user_id", userId).not("product_id", "is", null).limit(2000),
  ]);
  const products: Product[] = (mine ?? []).flatMap((r) => {
    const p = (Array.isArray(r.products) ? r.products[0] : r.products) as { product_name?: string; aliases?: string[] } | null;
    // Other names: Feeder's, plus the seller's own form names for it (what their campaigns are often called).
    const aliases = [...(Array.isArray(p?.aliases) ? p.aliases : []), ...(Array.isArray(r.form_names) ? r.form_names : [])].map(String);
    return p?.product_name ? [{ id: Number(r.product_id), name: String(p.product_name), aliases }] : [];
  });
  const links = new Map<string, number>();
  const refs = new Map((launches ?? []).map((l) => [String(l.ref), Number(l.product_id)]));
  if (refs.size) {
    const { data: nodes } = await db.from("ad_nodes").select("launch_ref, platform_id").eq("user_id", userId).eq("platform", "meta").eq("level", "ad").not("platform_id", "is", null).in("launch_ref", [...refs.keys()].slice(0, 1000));
    for (const n of nodes ?? []) {
      const pid = refs.get(String(n.launch_ref));
      if (pid) links.set(String(n.platform_id), pid);
    }
  }
  return { products, links };
}

export async function loadHours(userId: string, accountIds: string[]): Promise<HourRow[]> {
  if (!accountIds.length) return [];
  const db = feederDb();
  const rows = await all<Record<string, unknown>>((f, t) => db.from("scale_hours").select("account_id, day, hour, spend, impressions, link_clicks, results").eq("user_id", userId).in("account_id", accountIds).order("day").order("hour").range(f, t));
  return rows.map((r) => ({ account_id: String(r.account_id), day: String(r.day), hour: num(r.hour), spend: num(r.spend), impressions: num(r.impressions), link_clicks: num(r.link_clicks), results: num(r.results) }));
}

export async function loadSegments(userId: string, accountIds: string[]): Promise<SegmentRow[]> {
  if (!accountIds.length) return [];
  const { data } = await feederDb().from("scale_segments").select("account_id, kind, key, spend, impressions, link_clicks, results").eq("user_id", userId).in("account_id", accountIds).limit(2000);
  return (data ?? []).map((r) => ({ account_id: String(r.account_id), kind: r.kind as SegmentRow["kind"], key: String(r.key), spend: num(r.spend), impressions: num(r.impressions), link_clicks: num(r.link_clicks), results: num(r.results) }));
}

/** Lingo Feeder WhatsApp orders per ad (confirmed, not tests) since a time: the real cost per order. */
export async function lingoOrders(userId: string, sinceIso: string): Promise<Map<string, { orders: number; value: number }>> {
  const out = new Map<string, { orders: number; value: number }>();
  try {
    const { data } = await lfDb().from("orders").select("ad_id, total, status").eq("user_id", userId).eq("test", false).eq("status", "confirmed").gte("created_at", sinceIso).not("ad_id", "is", null).limit(5000);
    for (const o of data ?? []) {
      const id = String(o.ad_id);
      const v = out.get(id) ?? { orders: 0, value: 0 };
      v.orders += 1;
      v.value += Number(o.total) || 0;
      out.set(id, v);
    }
  } catch {
    // No Lingo Feeder (schema not exposed): no orders column.
  }
  return out;
}

/** Lead quality: confirmed orders (Converted) per ad since a time; null when no order file was uploaded yet. */
export async function leadOrders(userId: string, sinceIso: string): Promise<Map<string, number> | null> {
  const db = feederDb();
  const { count } = await db.from("lq_leads").select("lead_id", { count: "exact", head: true }).eq("user_id", userId);
  if (!count) return null;
  const rows = await all<{ ad_id: string | null }>((f, t) => db.from("lq_leads").select("ad_id").eq("user_id", userId).eq("status", "Converted").gte("lead_created_at", sinceIso).not("ad_id", "is", null).range(f, t));
  const out = new Map<string, number>();
  for (const r of rows) if (r.ad_id) out.set(String(r.ad_id), (out.get(String(r.ad_id)) ?? 0) + 1);
  return out;
}

export async function latestBrief(userId: string) {
  const { data } = await feederDb().from("scale_briefs").select("day, summary, tips, numbers, created_at").eq("user_id", userId).order("day", { ascending: false }).limit(1).maybeSingle();
  return data ? { day: String(data.day), summary: (data.summary as string | null) ?? "", tips: (Array.isArray(data.tips) ? data.tips : []) as string[], created_at: String(data.created_at) } : null;
}
