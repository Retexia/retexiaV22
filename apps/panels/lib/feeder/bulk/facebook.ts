import "server-only";

import { gateway, gatewayReady } from "../autopublish/gateway";
import { feederDb } from "../db";
import { sellerToken } from "../meta-connection";
import { cursorAfter, fresh, leadError, leadFilter, leadsCsv, leadsFileName, sinceFor, type GraphLead, type LeadWindow, type Pull } from "./leads-csv";

/**
 * Bulk create → Facebook Instant Forms: the seller's Pages, their forms, how many leads are
 * new, and the leads themselves as Leads Center CSVs. Every call goes through gateway()
 * with the Page's token: straight to Facebook for sellers with their own Business portfolio
 * (Connections), through Retexia's n8n gateway for the older partner way. Lead details only
 * pass through to the Feeder worker; Retexia keeps nothing but the position (lead_pulls).
 */

export type LeadPage = { id: string; name: string };
export type LeadForm = { id: string; name: string; status: string; page_id: string; page_name: string; leads_count: number | null; created_time: string | null };
export type FormCheck = LeadForm & { fresh: number | null; more: boolean; first: boolean; problem: string | null };
export type FacebookLeads = { ready: boolean; problem: string | null; pages: (LeadPage & { problem: string | null })[]; forms: FormCheck[] };

const FORM_FIELDS = "id,name,status,leads_count,created_time";
const LEAD_FIELDS = "id,created_time,ad_id,ad_name,adset_id,adset_name,campaign_id,campaign_name,form_id,is_organic,platform,field_data";
const LEAD_FIELDS_BASIC = "id,created_time,ad_id,form_id,field_data";
/** At most this many leads per form in one build (Facebook gives 500 a page). */
const MAX_LEADS = 3000;
/** Forms counted at once (Facebook rate limits are per Page). */
const AT_ONCE = 6;

type Body = { data?: unknown[]; paging?: { next?: string; cursors?: { after?: string } } } | null;
const after = (b: Body) => (b?.paging?.next ? b.paging.cursors?.after ?? null : null);

/** Runs fn over items, n at a time. */
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]!);
    }
  }));
  return out;
}

/** The Pages whose forms Bulk create reads: the ones the seller's token reaches (Connections), else Autopublish's Page. */
export async function leadPages(userId: string): Promise<{ pages: LeadPage[]; problem: string | null }> {
  const db = feederDb();
  const own = await sellerToken(userId).catch(() => null);
  if (own) {
    const { data } = await db.from("meta_assets").select("asset_id, name, status").eq("user_id", userId).eq("kind", "page").neq("status", "gone");
    const pages = (data ?? []).map((p) => ({ id: String(p.asset_id), name: String(p.name ?? `Page ${p.asset_id}`) }));
    return { pages, problem: pages.length ? null : "Your Business portfolio doesn't reach a Facebook Page yet. In Connections, give your System User your Page, then press Check again." };
  }
  const { data: acc } = await db.from("ad_accounts").select("meta_page_id").eq("user_id", userId).maybeSingle();
  const pid = (acc?.meta_page_id as string | null) ?? null;
  if (pid && gatewayReady()) return { pages: [{ id: pid, name: "Your Facebook Page" }], problem: null };
  return { pages: [], problem: "Connect your Facebook Business portfolio in Connections first. Then Retexia reads your Instant Form leads itself." };
}

/** Every Instant Form on these Pages (newest first). */
export async function formsOf(page: LeadPage): Promise<{ forms: LeadForm[]; problem: string | null }> {
  const forms: LeadForm[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 6; i++) {
    const r = await gateway({ action: "meta_page", method: "GET", page_id: page.id, path: `${page.id}/leadgen_forms`, params: { fields: FORM_FIELDS, limit: 200, ...(cursor ? { after: cursor } : {}) } }, 45_000);
    if (!r.ok) return { forms, problem: r.network ? "Retexia couldn't reach Facebook just now." : leadError(r.body) };
    const body = r.body as Body;
    for (const f of (body?.data ?? []) as Record<string, unknown>[]) {
      if (!f?.id) continue;
      forms.push({
        id: String(f.id),
        name: String(f.name ?? `Form ${f.id}`),
        status: String(f.status ?? "ACTIVE"),
        page_id: page.id,
        page_name: page.name,
        leads_count: f.leads_count === undefined || f.leads_count === null ? null : Number(f.leads_count),
        created_time: f.created_time ? String(f.created_time) : null,
      });
    }
    cursor = after(body);
    if (!cursor) break;
  }
  return { forms, problem: null };
}

async function pullsOf(userId: string): Promise<Map<string, Pull>> {
  const { data, error } = await feederDb().from("lead_pulls").select("form_id, pulled_until, edge_ids, leads_count").eq("user_id", userId);
  if (error) throw new Error(/lead_pulls/.test(error.message) ? "Bulk create needs migration 0059 (feeder.lead_pulls) in Supabase." : `lead pulls: ${error.message}`);
  return new Map((data ?? []).map((p) => [String(p.form_id), { pulled_until: (p.pulled_until as string | null) ?? null, edge_ids: (p.edge_ids as string[] | null) ?? [], leads_count: (p.leads_count as number | null) ?? null }]));
}

/** Reads a form's leads from `since` on (only id + time when `ids` is set). */
export async function readLeads(form: LeadForm, since: string, idsOnly: boolean, max = MAX_LEADS): Promise<{ leads: GraphLead[]; more: boolean; problem: string | null }> {
  const leads: GraphLead[] = [];
  let cursor: string | null = null;
  let fields = idsOnly ? "id,created_time" : LEAD_FIELDS;
  for (let i = 0; i < 20 && leads.length < max; i++) {
    const r = await gateway({ action: "meta_page", method: "GET", page_id: form.page_id, path: `${form.id}/leads`, params: { fields, limit: 500, filtering: leadFilter(since), ...(cursor ? { after: cursor } : {}) } }, 45_000);
    if (!r.ok) {
      // Some tokens may not read ad / campaign names: the answers are what matters.
      if (!idsOnly && fields === LEAD_FIELDS && i === 0 && (r.body as { error?: { code?: number } } | null)?.error?.code === 100) {
        fields = LEAD_FIELDS_BASIC;
        i--;
        continue;
      }
      return { leads, more: false, problem: r.network ? "Retexia couldn't reach Facebook just now." : leadError(r.body) };
    }
    const body = r.body as Body;
    leads.push(...((body?.data ?? []) as GraphLead[]).filter((l) => l && l.id));
    cursor = after(body);
    if (!cursor) return { leads, more: false, problem: null };
  }
  return { leads, more: Boolean(cursor), problem: null };
}

/** Is it worth reading this form? Unchanged leads_count since the last courier file = nothing new. */
function worthReading(f: LeadForm, pull: Pull | undefined, window: LeadWindow) {
  if (f.status === "DELETED" || f.status === "DRAFT") return false;
  if (f.leads_count === 0) return false;
  if (window === "new" && pull?.pulled_until && f.leads_count !== null && pull.leads_count === f.leads_count) return false;
  return true;
}

/** The seller's forms and how many leads each has to take (the Bulk create screen). */
export async function checkLeads(userId: string, window: LeadWindow, now = new Date()): Promise<FacebookLeads> {
  const { pages, problem } = await leadPages(userId);
  if (!pages.length) return { ready: false, problem, pages: [], forms: [] };
  const [lists, pulls] = await Promise.all([Promise.all(pages.map(formsOf)), pullsOf(userId)]);
  const all = lists.flatMap((l) => l.forms);
  const checks = await pool(all, AT_ONCE, async (f): Promise<FormCheck> => {
    const pull = pulls.get(f.id);
    const first = !pull?.pulled_until;
    if (!worthReading(f, pull, window)) return { ...f, fresh: 0, more: false, first, problem: null };
    const since = sinceFor(pull, window, now);
    const r = await readLeads(f, since, true, 1500);
    return { ...f, fresh: r.problem ? null : fresh(r.leads, since, window === "new" ? pull?.edge_ids : []).length, more: r.more, first, problem: r.problem };
  });
  // Forms with leads to take first, then the newest forms.
  checks.sort((a, b) => Number((b.fresh ?? 0) > 0) - Number((a.fresh ?? 0) > 0) || String(b.created_time ?? "").localeCompare(String(a.created_time ?? "")));
  return {
    ready: true,
    problem: null,
    pages: pages.map((p, i) => ({ ...p, problem: lists[i]!.problem })),
    forms: checks,
  };
}

export type PulledFile = { file: File; form: LeadForm; leads: GraphLead[]; before: Pull | undefined; more: boolean; item_code: string | null };
export type Pulled = { files: PulledFile[]; problems: string[]; leads: number };

/**
 * The chosen forms' leads, one Leads Center CSV per form (forms not on the seller's Pages are ignored).
 * `codeOf` = the item code of the product Retexia already knows a form is for (bulk/resolve.ts).
 */
export async function pullLeads(userId: string, formIds: string[], window: LeadWindow, now = new Date(), codeOf?: (form: LeadForm, leads: GraphLead[]) => string | null): Promise<Pulled> {
  const { pages, problem } = await leadPages(userId);
  if (!pages.length) return { files: [], problems: [problem ?? "No Facebook Page connected."], leads: 0 };
  const [lists, pulls] = await Promise.all([Promise.all(pages.map(formsOf)), pullsOf(userId)]);
  const wanted = new Set(formIds);
  const forms = lists.flatMap((l) => l.forms).filter((f) => wanted.has(f.id));
  const problems = lists.map((l, i) => (l.problem && pages[i] ? `${pages[i]!.name}: ${l.problem}` : null)).filter((p): p is string => Boolean(p));
  const read = await pool(forms, AT_ONCE, async (f) => {
    const pull = pulls.get(f.id);
    const since = sinceFor(pull, window, now);
    const r = await readLeads(f, since, false);
    return { f, pull, r, leads: fresh(r.leads, since, window === "new" ? pull?.edge_ids : []) };
  });
  const files: PulledFile[] = [];
  for (const { f, pull, r, leads } of read) {
    if (r.problem) problems.push(`${f.name}: ${r.problem}`);
    // Facebook gives the newest leads first: past the limit, the oldest of this period are left out.
    else if (r.more) problems.push(`${f.name}: over ${MAX_LEADS.toLocaleString()} leads in this period. The newest ${MAX_LEADS.toLocaleString()} are in this file; download the older ones from Leads Center.`);
    if (!leads.length) continue;
    const code = codeOf?.(f, leads) ?? null;
    const csv = leadsCsv(f.name, f.id, leads, code);
    files.push({ file: new File([csv], leadsFileName(f.name, now), { type: "text/csv" }), form: f, leads, before: pull, more: r.more, item_code: code });
  }
  return { files, problems, leads: files.reduce((s, x) => s + x.leads.length, 0) };
}

/** After the courier file was made: remember the newest lead of each form, so the next build takes only newer ones. */
export async function savePulls(userId: string, pulled: PulledFile[]) {
  if (!pulled.length) return;
  const now = new Date().toISOString();
  const rows = pulled.map(({ form, leads, before, more }) => ({
    user_id: userId,
    form_id: form.id,
    page_id: form.page_id,
    form_name: form.name.slice(0, 300),
    ...cursorAfter(before, leads),
    leads_count: more ? null : form.leads_count,
    updated_at: now,
  }));
  const { error } = await feederDb().from("lead_pulls").upsert(rows, { onConflict: "user_id,form_id" });
  if (error) console.error("[feeder] lead pulls", error.message);
}
