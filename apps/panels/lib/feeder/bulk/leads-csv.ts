/**
 * Bulk create → Facebook Instant Forms. Leads read from the Graph API become the same CSV
 * Leads Center's "Download" gives (id, created_time, ad / ad set / campaign, form_name, then
 * one column per question), so the Feeder worker reads them exactly like a downloaded file.
 * Pure: no server code (scripts/test-bulk-leads.mjs runs it).
 */

/** How far back a build reads: "new" = since the last courier file (first time: the last 24 hours). */
export const WINDOWS = { new: "New since my last courier file", "1": "Last 24 hours", "3": "Last 3 days", "7": "Last 7 days" } as const;
export type LeadWindow = keyof typeof WINDOWS;
export const isWindow = (w: unknown): w is LeadWindow => typeof w === "string" && Object.hasOwn(WINDOWS, w);
/** A form never read before, in "new" mode: its last 24 hours. */
export const FIRST_TIME_HOURS = 24;

/** One lead as Facebook gives it (GET /{form}/leads). */
export type GraphLead = {
  id: string;
  created_time: string;
  ad_id?: string;
  ad_name?: string;
  adset_id?: string;
  adset_name?: string;
  campaign_id?: string;
  campaign_name?: string;
  form_id?: string;
  is_organic?: boolean;
  platform?: string;
  field_data?: { name?: string; values?: unknown[] }[];
};

/** What Retexia remembers about a form (feeder.lead_pulls). */
export type Pull = { pulled_until: string | null; edge_ids: string[]; leads_count: number | null };

const FIXED = ["id", "created_time", "ad_id", "ad_name", "adset_id", "adset_name", "campaign_id", "campaign_name", "form_id", "form_name", "is_organic", "platform"] as const;

/** Unix seconds Facebook's filter compares with ("time_created" GREATER_THAN). */
export const unix = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

/**
 * Where a read starts (ISO time, exclusive by the second's edge ids) for this form.
 * "new": the newest lead already pulled (first time: the last 24 hours); otherwise N days back.
 */
export function sinceFor(pull: Pull | null | undefined, window: LeadWindow, now: Date): string {
  if (window !== "new") return new Date(now.getTime() - Number(window) * 86_400_000).toISOString();
  if (pull?.pulled_until) return new Date(pull.pulled_until).toISOString();
  return new Date(now.getTime() - FIRST_TIME_HOURS * 3_600_000).toISOString();
}

/** The filter for GET /{form}/leads: leads from `since`'s second on (that second's known ids are dropped by fresh()). */
export function leadFilter(since: string) {
  return [{ field: "time_created", operator: "GREATER_THAN", value: unix(since) - 1 }];
}

/**
 * Only the leads not already in a courier file: newer than `since`, or in its very second
 * but not one of the ids remembered for it. Oldest first, each lead once.
 */
export function fresh(leads: GraphLead[], since: string, edge: string[] = []): GraphLead[] {
  const s = unix(since);
  const known = new Set(edge);
  const seen = new Set<string>();
  return leads
    .filter((l) => {
      if (!l?.id || seen.has(l.id)) return false;
      seen.add(l.id);
      const t = unix(l.created_time);
      return Number.isFinite(t) && (t > s || (t === s && !known.has(l.id)));
    })
    .sort((a, b) => unix(a.created_time) - unix(b.created_time) || a.id.localeCompare(b.id));
}

/** After a courier file was made: the newest lead's time and the ids in that second (kept with the ones already known for it). */
export function cursorAfter(before: Pull | null | undefined, leads: GraphLead[]): { pulled_until: string | null; edge_ids: string[] } {
  const prev = before?.pulled_until ? unix(before.pulled_until) : null;
  const newest = leads.reduce((m, l) => Math.max(m, unix(l.created_time)), -Infinity);
  if (!Number.isFinite(newest) || (prev !== null && newest < prev)) return { pulled_until: before?.pulled_until ?? null, edge_ids: before?.edge_ids ?? [] };
  const ids = leads.filter((l) => unix(l.created_time) === newest).map((l) => l.id);
  const keep = prev === newest ? [...new Set([...(before?.edge_ids ?? []), ...ids])] : ids;
  return { pulled_until: new Date(newest * 1000).toISOString(), edge_ids: keep.slice(-200) };
}

/** A lead's answer as text (Facebook gives a list; several choices are joined). */
const answer = (values: unknown[] | undefined) => (Array.isArray(values) ? values.map((v) => String(v ?? "").trim()).filter(Boolean).join(", ") : "");

const cell = (v: string) => (/[",\r\n]/.test(v) || /^\s|\s$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/**
 * One form's leads as a Leads Center CSV (UTF-8 with BOM, comma separated): the fixed
 * columns, then each question in the order it first appears.
 */
/**
 * `itemCode`: the product Retexia already knows this form is for (the seller picked it, or Autopublish
 * made the form or its ads). It goes in an item_code column, which the worker uses before any name.
 */
export function leadsCsv(formName: string, formId: string, leads: GraphLead[], itemCode?: string | null): string {
  const questions: string[] = [];
  for (const l of leads) for (const f of l.field_data ?? []) {
    const q = String(f?.name ?? "").trim();
    if (q && !questions.includes(q) && !(FIXED as readonly string[]).includes(q)) questions.push(q);
  }
  const code = itemCode?.trim() || null;
  if (code) for (let i = questions.length - 1; i >= 0; i--) if (/^(item_?code|item_id|sku|product_code|code)$/i.test(questions[i]!)) questions.splice(i, 1);
  const head = [...FIXED, ...questions, ...(code ? ["item_code"] : [])];
  const rows = leads.map((l) => {
    const by = new Map((l.field_data ?? []).map((f) => [String(f?.name ?? "").trim(), answer(f?.values)]));
    const fixed: Record<(typeof FIXED)[number], string> = {
      id: `l:${l.id}`,
      created_time: l.created_time ?? "",
      ad_id: l.ad_id ? `ag:${l.ad_id}` : "",
      ad_name: l.ad_name ?? "",
      adset_id: l.adset_id ? `as:${l.adset_id}` : "",
      adset_name: l.adset_name ?? "",
      campaign_id: l.campaign_id ? `c:${l.campaign_id}` : "",
      campaign_name: l.campaign_name ?? "",
      form_id: `f:${l.form_id ?? formId}`,
      form_name: formName,
      is_organic: l.is_organic === undefined ? "" : String(l.is_organic),
      platform: l.platform ?? "",
    };
    return [...FIXED.map((k) => fixed[k]), ...questions.map((q) => by.get(q) ?? ""), ...(code ? [code] : [])];
  });
  return "﻿" + [head, ...rows].map((r) => r.map((v) => cell(String(v))).join(",")).join("\r\n") + "\r\n";
}

/** The file name Leads Center would give it ("<form>_Leads_<date>.csv"); the worker also reads the product from it. */
export function leadsFileName(formName: string, now: Date): string {
  const safe = formName.replace(/[\\/:*?"<>|\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Instant form";
  return `${safe}_Leads_${now.toISOString().slice(0, 10)}.csv`;
}

/** Facebook's error as one short sentence for the seller (permissions explained). */
export function leadError(body: unknown): string {
  const e = (body as { error?: { code?: number; error_subcode?: number; message?: string } } | null)?.error;
  const msg = String(e?.message ?? "Facebook said no").replace(/\.+$/, "").slice(0, 200);
  if (e?.code === 200 || e?.code === 10 || /permission|leads access|leads_retrieval/i.test(msg)) {
    return `Facebook won't show these leads (${msg}). In Business settings → Integrations → Leads access, give your System User access to this Page, and make sure the token has leads_retrieval.`;
  }
  return msg;
}
