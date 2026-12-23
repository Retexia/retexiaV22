/**
 * Scale: Facebook Marketing API answers → Scale's rows. Pure (tests use it too).
 * Budgets come in the currency's smallest unit (cents) and go back the same way.
 */
import type { Day, HourRow, Level, Obj, SegmentRow } from "./rules";

/** Currencies without cents on Facebook (budgets are whole units). */
const NO_CENTS = new Set(["CLP", "COP", "CRC", "HUF", "ISK", "IDR", "JPY", "KRW", "PYG", "TWD", "VND"]);
export const offsetOf = (currency: string) => (NO_CENTS.has(currency) ? 1 : 100);
export const fromMinor = (v: unknown, currency: string): number | null => (v === null || v === undefined || v === "" || !Number(v) ? null : Number(v) / offsetOf(currency));
export const toMinor = (major: number, currency: string) => String(Math.round(major * offsetOf(currency)));

type Act = { action_type?: string; value?: string | number };
/** Leads: the biggest of Facebook's lead counts ("lead" already includes form and website leads). Chats: WhatsApp / Messenger conversations started. */
const LEADS = ["lead", "onsite_conversion.lead_grouped", "leadgen_grouped", "offsite_conversion.fb_pixel_lead", "onsite_web_lead"];
const CHATS = ["onsite_conversion.messaging_conversation_started_7d"];
export function resultsOf(actions: unknown): { leads: number; msgs: number } {
  const list = Array.isArray(actions) ? (actions as Act[]) : [];
  const val = (types: string[]) => Math.max(0, ...list.filter((a) => types.includes(String(a.action_type))).map((a) => Math.round(Number(a.value) || 0)));
  return { leads: val(LEADS), msgs: val(CHATS) };
}

const int = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
const money = (v: unknown) => Math.round((Number(v) || 0) * 100) / 100;
const id = (v: unknown) => (v !== undefined && v !== null && /^\d{5,25}$/.test(String(v)) ? String(v) : null);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

/** One insights row (level=ad, time_increment=1). */
export function dayRow(r: Row, accountId: string): Day | null {
  const ad = id(r.ad_id);
  if (!ad || !/^\d{4}-\d{2}-\d{2}$/.test(String(r.date_start))) return null;
  const { leads, msgs } = resultsOf(r.actions);
  return {
    account_id: accountId, ad_id: ad, adset_id: id(r.adset_id), campaign_id: id(r.campaign_id), day: String(r.date_start),
    spend: money(r.spend), impressions: int(r.impressions), reach: int(r.reach), clicks: int(r.clicks), link_clicks: int(r.inline_link_clicks), leads, msgs,
  };
}

/** One row of breakdowns=hourly_stats_aggregated_by_advertiser_time_zone ("13:00:00 - 13:59:59"). */
export function hourRow(r: Row, accountId: string): HourRow | null {
  const h = Number(String(r.hourly_stats_aggregated_by_advertiser_time_zone ?? "").slice(0, 2));
  if (!Number.isInteger(h) || h < 0 || h > 23 || !/^\d{4}-\d{2}-\d{2}$/.test(String(r.date_start))) return null;
  const { leads, msgs } = resultsOf(r.actions);
  // Leads only: a lead campaign's chats aren't leads, and Scale works on lead campaigns (chats: coming soon).
  void msgs;
  return { account_id: accountId, day: String(r.date_start), hour: h, spend: money(r.spend), impressions: int(r.impressions), link_clicks: int(r.inline_link_clicks), results: leads };
}

/** One row of an age+gender / region / placement breakdown. */
export function segmentRow(r: Row, kind: SegmentRow["kind"], accountId: string): SegmentRow | null {
  const key =
    kind === "age_gender" ? `${r.age ?? "?"}|${r.gender ?? "unknown"}` : kind === "region" ? String(r.region ?? "") : `${r.publisher_platform ?? "?"}|${r.platform_position ?? "?"}`;
  if (!key || key.length > 200) return null;
  const { leads } = resultsOf(r.actions);
  return { account_id: accountId, kind, key, spend: money(r.spend), impressions: int(r.impressions), link_clicks: int(r.inline_link_clicks), results: leads };
}

/** A campaign / ad set / ad from the Marketing API. */
export function objectRow(o: Row, level: Level, accountId: string, currency: string): Obj | null {
  const oid = id(o.id);
  if (!oid) return null;
  const c = (o.creative ?? {}) as Row;
  const spec = (c.object_story_spec ?? {}) as Row;
  const ld = (spec.link_data ?? {}) as Row;
  const vd = (spec.video_data ?? {}) as Row;
  const cut = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
  return {
    id: oid,
    account_id: accountId,
    level,
    campaign_id: level === "campaign" ? oid : id(o.campaign_id),
    adset_id: level === "ad" ? id(o.adset_id) : level === "adset" ? oid : null,
    name: cut(o.name, 400),
    status: cut(o.status, 40),
    effective_status: cut(o.effective_status, 40),
    objective: level === "campaign" ? cut(o.objective, 60) : null,
    daily_budget: level === "ad" ? null : fromMinor(o.daily_budget, currency),
    lifetime_budget: level === "ad" ? null : fromMinor(o.lifetime_budget, currency),
    frequency_7d: null,
    created_time: typeof o.created_time === "string" ? o.created_time : null,
    thumbnail_url: level === "ad" ? cut(c.thumbnail_url, 2000) : null,
    body: level === "ad" ? cut(c.body ?? ld.message ?? vd.message, 2000) : null,
    title: level === "ad" ? cut(c.title ?? ld.name ?? vd.title, 400) : null,
    format: level === "ad" ? formatOf(c) : null,
  };
}

/** An ad's format from its creative: video, carousel (2+ cards), image, or other. */
export function formatOf(c: Row): "video" | "image" | "carousel" | "other" {
  const spec = (c.object_story_spec ?? {}) as Row;
  const ld = (spec.link_data ?? {}) as Row;
  const type = String(c.object_type ?? "").toUpperCase();
  if (c.video_id || spec.video_data || type === "VIDEO") return "video";
  if (Array.isArray(ld.child_attachments) && ld.child_attachments.length > 1) return "carousel";
  if (type === "PHOTO" || c.image_url || c.image_hash || ld.image_hash || ld.picture || spec.photo_data || type === "SHARE") return "image";
  return "other";
}

/** Facebook's error as one short sentence (and its code). */
export function fbError(body: unknown, status = 0): { code: number; message: string } {
  const e = ((body && typeof body === "object" ? (body as Row).error : null) ?? {}) as Row;
  return { code: Number(e.code) || status || 0, message: String(e.error_user_msg || e.message || `Facebook replied ${status}`).replace(/\s+/g, " ").slice(0, 300) };
}
