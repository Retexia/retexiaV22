import "server-only";

import { gateway, type GatewayReply } from "../autopublish/gateway";
import { feederDb } from "../db";
import { dayRow, fbError, hourRow, objectRow, segmentRow } from "./parse";
import { addDays, localDay, type Day, type HourRow, type Level, type Obj, type SegmentRow } from "./rules";

/**
 * Scale reads an ad account from Facebook (always inside asSeller(): the seller's own token, or
 * Retexia's n8n gateway for sellers on the partner way). Read-only calls:
 *   every run   the account (currency, time zone), ads per day (last 4 days; 31 the first time / once a day),
 *               how often each ad was seen (7 days), the live campaigns / ad sets / ads (+ any that spent)
 *   once a day  the account hour by hour (28 days) and by age + gender, region, placement (14 days)
 *   learning    older days, 30 at a time, back to 90 days (then the ads that spent in them)
 */

export class FbProblem extends Error {}

const INSIGHT_FIELDS = "ad_id,adset_id,campaign_id,spend,impressions,reach,clicks,inline_link_clicks,actions,date_start";
const SEG_FIELDS = "spend,impressions,inline_link_clicks,actions,date_start";
const LIVE = ["ACTIVE", "IN_PROCESS", "WITH_ISSUES", "PENDING_REVIEW", "PREAPPROVED", "PENDING_BILLING_INFO"];
const FIELDS: Record<Level, string> = {
  campaign: "id,name,status,effective_status,objective,daily_budget,lifetime_budget,created_time",
  adset: "id,name,status,effective_status,campaign_id,daily_budget,lifetime_budget,created_time",
  ad: "id,name,status,effective_status,campaign_id,adset_id,created_time,creative{thumbnail_url,body,title,object_type,video_id,image_url,object_story_spec{link_data{message,name,image_hash,child_attachments{link}},video_data{message,title}}}",
};
/** How far back Scale reads an account for learning (30 more days a run until it has them). */
export const HISTORY_DAYS = 90;
const EDGE: Record<Level, string> = { campaign: "campaigns", adset: "adsets", ad: "ads" };

/** A plain sentence for the seller about why Facebook said no. */
export function readProblem(r: GatewayReply): string {
  if (r.network) return "Retexia couldn't reach Facebook just now. It tries again within the hour.";
  const e = fbError(r.body, r.status);
  if ([4, 17, 32, 613, 80000, 80004].includes(e.code)) return "Facebook asked Retexia to slow down for a while. It tries again within the hour.";
  if ([10, 200, 190, 294, 283, 2635].includes(e.code) || /permission|access token|ads_read|ads_management/i.test(e.message)) {
    return `Facebook didn't let Retexia read this ad account (${e.message}). The token needs ads_read and ads_management on it (Connections → Check again).`;
  }
  return `Facebook said: ${e.message}`;
}

async function get(path: string, params: Record<string, unknown>) {
  const r = await gateway({ action: "meta", method: "GET", path, params }, 90_000);
  if (!r.ok) throw new FbProblem(readProblem(r));
  return r.body as { data?: Record<string, unknown>[]; paging?: { next?: string; cursors?: { after?: string } } } & Record<string, unknown>;
}

/** Every page of a list (at most `pages`). */
async function list(path: string, params: Record<string, unknown>, pages = 20) {
  const out: Record<string, unknown>[] = [];
  let after: string | undefined;
  for (let i = 0; i < pages; i++) {
    const body = await get(path, { ...params, ...(after ? { after } : {}) });
    out.push(...(body.data ?? []));
    after = body.paging?.next ? body.paging.cursors?.after : undefined;
    if (!after) break;
  }
  return out;
}

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/**
 * Campaigns / ad sets / ads by id. Graph v26 no longer takes ?ids=, so: the account's own list
 * filtered by id (50 at a time), then one by one (at most `oneByOne`) for any the list leaves out
 * (archived ones). `missing` = asked one by one and Facebook has no such object any more.
 */
export async function byIds(act: string, level: Level, ids: string[], fields: string, oneByOne = 40): Promise<{ rows: Record<string, unknown>[]; missing: string[] }> {
  const rows: Record<string, unknown>[] = [];
  const got = new Set<string>();
  for (const part of chunk(ids, 50)) {
    try {
      for (const o of await list(`${act}/${EDGE[level]}`, { fields, filtering: [{ field: "id", operator: "IN", value: part }], limit: 100 }, 2)) {
        rows.push(o);
        got.add(String(o.id));
      }
    } catch (e) {
      if (!(e instanceof FbProblem)) throw e;
      // The filtered list was refused: the one-by-one below still finds them.
    }
  }
  const missing: string[] = [];
  for (const id of ids.filter((x) => !got.has(x)).slice(0, oneByOne)) {
    const r = await gateway({ action: "meta", method: "GET", path: id, params: { fields } }, 30_000);
    if (r.ok && r.body && typeof r.body === "object" && (r.body as Record<string, unknown>).id) rows.push(r.body as Record<string, unknown>);
    else if (!r.network && fbError(r.body, r.status).code === 100) missing.push(id);
  }
  return { rows, missing };
}

/** Migration 0058 (format, history_from) run? Checked once a while; Scale works without it. */
let learningCols: { ok: boolean; at: number } | null = null;
export async function hasLearningColumns() {
  if (learningCols && (learningCols.ok || Date.now() - learningCols.at < 10 * 60_000)) return learningCols.ok;
  const { error } = await feederDb().from("scale_accounts").select("history_from").limit(1);
  learningCols = { ok: !error, at: Date.now() };
  return learningCols.ok;
}

export type SyncResult = { account_id: string; currency: string; timezone: string; days: number; objects: number; deep: boolean; history: number };

/** Reads one ad account into Scale's tables. Throws FbProblem with a sentence for the seller. */
export async function syncAccount(userId: string, accountId: string, opts: { deep: boolean; firstTime: boolean; history?: boolean }, now = new Date()): Promise<SyncResult> {
  const db = feederDb();
  const cols = await hasLearningColumns();
  const act = `act_${accountId}`;

  // 1. The account: its currency and time zone decide "a day" and the money.
  const info = await get(act, { fields: "name,currency,timezone_name,account_status" });
  const currency = /^[A-Z]{3}$/.test(String(info.currency ?? "")) ? String(info.currency) : "LKR";
  const timezone = String(info.timezone_name ?? "") || "Asia/Colombo";
  await db.from("scale_accounts").upsert({ user_id: userId, account_id: accountId, name: info.name ? String(info.name).slice(0, 200) : null, currency, timezone }, { onConflict: "user_id,account_id" });
  if (Number(info.account_status) && Number(info.account_status) !== 1) {
    throw new FbProblem(Number(info.account_status) === 2 ? "Meta has disabled this ad account." : Number(info.account_status) === 3 ? "This ad account has an unpaid balance: pay it in Ads Manager." : "This ad account isn't active in Ads Manager.");
  }

  // 2. Ads per day.
  const today = localDay(now, timezone);
  const since = addDays(today, opts.firstTime || opts.deep ? -31 : -4);
  const raw = await list(`${act}/insights`, { level: "ad", time_increment: 1, time_range: { since, until: today }, fields: INSIGHT_FIELDS, limit: 500 }, 40);
  const days = raw.map((r) => dayRow(r, accountId)).filter((d): d is Day => Boolean(d));
  await db.from("scale_daily").delete().eq("user_id", userId).eq("account_id", accountId).gte("day", since).lte("day", today);
  for (const part of chunk(days.map((d) => ({ user_id: userId, ...d })), 500)) {
    const { error } = await db.from("scale_daily").upsert(part, { onConflict: "user_id,ad_id,day" });
    if (error) throw new Error(`scale_daily: ${error.message}`);
  }

  // 3. How often each ad was seen in the last 7 days.
  const freq = new Map<string, number>();
  for (const r of await list(`${act}/insights`, { level: "ad", date_preset: "last_7d", fields: "ad_id,frequency", limit: 500 }, 10)) {
    if (r.ad_id) freq.set(String(r.ad_id), Math.round((Number(r.frequency) || 0) * 100) / 100);
  }

  // 4. History for learning: 30 days older each run, back to HISTORY_DAYS (0058 needed).
  let history = 0;
  const oldDays: Day[] = [];
  let historyFrom: string | null = null;
  if (cols && opts.history) {
    const { data: acc } = await db.from("scale_accounts").select("history_from").eq("user_id", userId).eq("account_id", accountId).maybeSingle();
    const from = (acc?.history_from as string | null) ?? since;
    const oldest = addDays(today, -HISTORY_DAYS);
    if (from > oldest) {
      const hSince = addDays(from, -30) < oldest ? oldest : addDays(from, -30);
      const old = await list(`${act}/insights`, { level: "ad", time_increment: 1, time_range: { since: hSince, until: addDays(from, -1) }, fields: INSIGHT_FIELDS, limit: 500 }, 40);
      const rows = old.map((r) => dayRow(r, accountId)).filter((d): d is Day => Boolean(d));
      for (const part of chunk(rows.map((d) => ({ user_id: userId, ...d })), 500)) {
        const { error } = await db.from("scale_daily").upsert(part, { onConflict: "user_id,ad_id,day" });
        if (error) throw new Error(`scale_daily: ${error.message}`);
      }
      history = rows.length;
      oldDays.push(...rows);
      historyFrom = hSince;
    } else historyFrom = from;
  }

  // 5. Campaigns, ad sets and ads: the live ones, plus any that spent in the days read.
  const objects = new Map<string, Obj>();
  for (const level of ["campaign", "adset", "ad"] as Level[]) {
    for (const o of await list(`${act}/${EDGE[level]}`, { fields: FIELDS[level], effective_status: LIVE, limit: 200 }, 10)) {
      const row = objectRow(o, level, accountId, currency);
      if (row) objects.set(row.id, row);
    }
  }
  const { data: knownRaw } = await db.from("scale_objects").select(cols ? "id, level, effective_status, format" : "id, level, effective_status").eq("user_id", userId).eq("account_id", accountId);
  const known = (knownRaw ?? []) as unknown as { id: string; level: Level; effective_status: string | null; format?: string | null }[];
  const have = new Set([...objects.keys(), ...known.map((k) => String(k.id))]);
  // Ads stored before Scale knew formats: read again (a few each run) so learning can compare video and photo.
  const missing: [string, Level][] = cols ? known.filter((k) => k.level === "ad" && !k.format && !objects.has(String(k.id))).slice(0, 100).map((k) => [String(k.id), "ad"]) : [];
  for (const d of [...days, ...oldDays]) {
    for (const [id, level] of [[d.ad_id, "ad"], [d.adset_id, "adset"], [d.campaign_id, "campaign"]] as [string | null, Level][]) {
      if (id && !have.has(id)) {
        have.add(id);
        missing.push([id, level]);
      }
    }
  }
  for (const level of ["campaign", "adset", "ad"] as Level[]) {
    const want = missing.filter((m) => m[1] === level).map((m) => m[0]);
    if (!want.length) continue;
    for (const o of (await byIds(act, level, want, FIELDS[level])).rows) {
      const row = objectRow(o, level, accountId, currency);
      if (row) objects.set(row.id, row);
    }
  }
  const seen = new Date().toISOString();
  const rows = [...objects.values()].map(({ format, ...o }) => ({ user_id: userId, ...o, ...(cols ? { format: format ?? null } : {}), frequency_7d: o.level === "ad" ? (freq.get(o.id) ?? null) : null, seen_at: seen }));
  for (const part of chunk(rows, 300)) {
    const { error } = await db.from("scale_objects").upsert(part, { onConflict: "user_id,id" });
    if (error) throw new Error(`scale_objects: ${error.message}`);
  }
  // Asked for a format but Facebook didn't show the ad (deleted): don't ask again.
  const noShow = missing.filter(([id, level]) => level === "ad" && !objects.has(id) && known.some((k) => k.id === id)).map(([id]) => id);
  if (cols && noShow.length) await db.from("scale_objects").update({ format: "other" }).eq("user_id", userId).in("id", noShow);
  // Known objects Facebook no longer lists as live (paused in Ads Manager, finished): mark them so the rules leave them.
  const gone = known.filter((k) => LIVE.includes(String(k.effective_status)) && !objects.has(String(k.id))).map((k) => String(k.id)).slice(0, 500);
  const levelOf = new Map(known.map((k) => [String(k.id), k.level]));
  for (const level of ["campaign", "adset", "ad"] as Level[]) {
    const want = gone.filter((id) => levelOf.get(id) === level);
    if (!want.length) continue;
    const r = await byIds(act, level, want, "id,status,effective_status", 20).catch(() => null);
    for (const v of r?.rows ?? []) {
      if (v.effective_status) await db.from("scale_objects").update({ status: v.status ? String(v.status) : null, effective_status: String(v.effective_status), seen_at: seen }).eq("user_id", userId).eq("id", String(v.id));
    }
    for (const id of r?.missing ?? []) await db.from("scale_objects").update({ status: "DELETED", effective_status: "DELETED", seen_at: seen }).eq("user_id", userId).eq("id", id);
  }
  if (!opts.firstTime && freq.size) {
    // Frequency for ads that only spent earlier (not live): keep it current too.
    const knownIds = new Set(known.map((k) => String(k.id)));
    for (const [id, f] of [...freq].filter(([id]) => !objects.has(id) && knownIds.has(id)).slice(0, 200)) await db.from("scale_objects").update({ frequency_7d: f }).eq("user_id", userId).eq("id", id);
  }

  // 6. Once a day: hours, ages, regions, placements.
  if (opts.deep) {
    const hSince = addDays(today, -28);
    const hRaw = await list(`${act}/insights`, { level: "account", time_increment: 1, time_range: { since: hSince, until: addDays(today, -1) }, breakdowns: "hourly_stats_aggregated_by_advertiser_time_zone", fields: SEG_FIELDS, limit: 1000 }, 10);
    const hours = hRaw.map((r) => hourRow(r, accountId)).filter((h): h is HourRow => Boolean(h));
    await db.from("scale_hours").delete().eq("user_id", userId).eq("account_id", accountId);
    for (const part of chunk(hours.map((h) => ({ user_id: userId, ...h })), 500)) await db.from("scale_hours").upsert(part, { onConflict: "user_id,account_id,day,hour" });

    const segs: SegmentRow[] = [];
    for (const [kind, breakdowns] of [["age_gender", "age,gender"], ["region", "region"], ["placement", "publisher_platform,platform_position"]] as const) {
      const r = await list(`${act}/insights`, { level: "account", date_preset: "last_14d", breakdowns, fields: SEG_FIELDS, limit: 500 }, 5);
      segs.push(...r.map((x) => segmentRow(x, kind, accountId)).filter((x): x is SegmentRow => Boolean(x)));
    }
    await db.from("scale_segments").delete().eq("user_id", userId).eq("account_id", accountId);
    // The same key twice (Facebook sometimes splits a row): add them up.
    const merged = new Map<string, SegmentRow>();
    for (const s of segs) {
      const k = `${s.kind}|${s.key}`;
      const m = merged.get(k);
      if (m) Object.assign(m, { spend: m.spend + s.spend, impressions: m.impressions + s.impressions, link_clicks: m.link_clicks + s.link_clicks, results: m.results + s.results });
      else merged.set(k, { ...s });
    }
    for (const part of chunk([...merged.values()].map((s) => ({ user_id: userId, ...s, updated_at: seen })), 500)) await db.from("scale_segments").upsert(part, { onConflict: "user_id,account_id,kind,key" });
  }

  await db
    .from("scale_accounts")
    .update({ last_sync_at: seen, ...(opts.deep ? { last_deep_at: seen } : {}), ...(historyFrom ? { history_from: historyFrom } : {}), problem: null })
    .eq("user_id", userId)
    .eq("account_id", accountId);
  return { account_id: accountId, currency, timezone, days: days.length, objects: objects.size, deep: opts.deep, history };
}
