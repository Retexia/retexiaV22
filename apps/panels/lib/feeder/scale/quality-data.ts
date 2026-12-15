import "server-only";

import { gateway } from "../autopublish/gateway";
import { asSeller } from "../meta-connection";
import { leadPages, formsOf, readLeads, type LeadForm } from "../bulk/facebook";
import type { GraphLead } from "../bulk/leads-csv";
import { indexes, knownForms, productOfForm } from "../bulk/resolve";
import { resolveName } from "../bulk/match";
import { productsForWorker } from "../data";
import { feederDb } from "../db";
import {
  capiEvent,
  eventsFor,
  match,
  phoneOf,
  productKey,
  readOrders,
  sendable,
  type Coverage,
  type Decision,
  type Lead,
  type Outcome,
  type Planned,
  type Review,
  type Status,
} from "./quality";

/**
 * Scale → Lead quality, the server side: the seller's leads from Facebook (read with their
 * own connection, phones kept in memory only), the match, the saved preview, and the
 * Conversions API events after the seller approves.
 */

/** Leads made this long before the file's first date are read too: an order can be for one. */
const LOOKBACK_DAYS = 3;
const AT_ONCE = 6;
const BATCH = 500;

export type LeadMeta = { page_id: string; form_id: string; ad_id: string | null; product_id: string | null; product_name: string | null; created: string };

/** What a status for Meta would be: the event names. */
export type PlanRow = { lead: string; status: Status; before: Status | null; events: Status[]; flags: string[]; invoices: string[]; saved_only: boolean };

/** Everything saved for one upload. No names, phones or addresses. */
export type Plan = {
  rows: PlanRow[];
  repeats: string[];
  review: Review[];
  askAgain: boolean;
  notQualified: number;
  leads: Record<string, LeadMeta>;
  statuses: Record<string, string>;
  products: string[];
  unknown: string[];
  problems: string[];
  /** Pages of these leads with no dataset yet (Settings). */
  missingDataset: string[];
};

export type Answers = {
  /** Unknown status in the file → what it means ("skip" = leave those orders out). */
  statuses: Record<string, "Intake" | "Converted" | "Lost" | "skip">;
  /** Damaged phone (file row) → the lead the seller confirmed, or "" for none. */
  confirmed: Record<string, string>;
};

const AS_FILE: Record<string, string> = { Intake: "Pending", Converted: "Packed", Lost: "Cancel Order" };

function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  return Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]!);
      }
    }),
  ).then(() => out);
}

/** The phone answer of a lead (any field with "phone" in its name, else any answer that is a mobile number). */
function leadPhone(l: GraphLead) {
  const fields = l.field_data ?? [];
  const named = fields.find((f) => /phone|mobile|whatsapp|දුරකථන/i.test(String(f?.name ?? "")));
  const pick = (f: { values?: unknown[] } | undefined) => phoneOf(Array.isArray(f?.values) ? f!.values[0] : "");
  if (named) return pick(named);
  for (const f of fields) {
    const p = pick(f);
    if (p.kind === "ok") return p;
  }
  return phoneOf("");
}

/** The seller's Instant Form leads made since `since`, with each form's product (phones in memory only). */
async function sellerLeads(userId: string, since: string): Promise<{ leads: Lead[]; meta: Map<string, LeadMeta>; problems: string[]; products: Awaited<ReturnType<typeof productsForWorker>> }> {
  const { pages, problem } = await leadPages(userId);
  if (!pages.length) return { leads: [], meta: new Map(), problems: [problem ?? "No Facebook Page connected."], products: [] };
  const [lists, known, products] = await Promise.all([Promise.all(pages.map(formsOf)), knownForms(userId), productsForWorker(userId)]);
  const idxs = indexes(products);
  const nameOf = new Map(products.map((p) => [String(p.product_id), p.product_name]));
  const problems = lists.map((l, i) => (l.problem ? `${pages[i]!.name}: ${l.problem}` : null)).filter((p): p is string => Boolean(p));
  const forms = lists.flatMap((l) => l.forms).filter((f) => f.status !== "DELETED" && f.status !== "DRAFT" && f.leads_count !== 0);
  const read = await pool(forms, AT_ONCE, async (f: LeadForm) => ({ f, r: await readLeads(f, since, false) }));
  const leads: Lead[] = [];
  const meta = new Map<string, LeadMeta>();
  for (const { f, r } of read) {
    if (r.problem) problems.push(`${f.name}: ${r.problem}`);
    if (r.more) problems.push(`${f.name}: more leads than Retexia reads at once; the oldest of this period were left out.`);
    const pid = productOfForm({ id: f.id, name: f.name }, r.leads.map((l) => l.ad_id), known, idxs);
    const product = pid ? String(pid) : null;
    for (const l of r.leads) {
      leads.push({ id: String(l.id), created_time: new Date(l.created_time).toISOString(), form_id: f.id, ad_id: l.ad_id ? String(l.ad_id) : null, product, phone: leadPhone(l) });
      meta.set(String(l.id), { page_id: f.page_id, form_id: f.id, ad_id: l.ad_id ? String(l.ad_id) : null, product_id: product, product_name: product ? (nameOf.get(product) ?? f.name) : null, created: new Date(l.created_time).toISOString() });
    }
  }
  return { leads, meta, problems, products };
}

type Before = { status: Status; intake_sent: boolean; first_seen_at: string; lead_created_at: string; changes: number };

async function known(userId: string, ids: string[]): Promise<Map<string, Before>> {
  const out = new Map<string, Before>();
  for (let i = 0; i < ids.length; i += 500) {
    const { data, error } = await feederDb().from("lq_leads").select("lead_id, status, intake_sent, first_seen_at, lead_created_at, changes").eq("user_id", userId).in("lead_id", ids.slice(i, i + 500));
    if (error) throw new Error(/lq_leads/.test(error.message) ? "Lead quality needs migration 0064 in Supabase." : error.message);
    for (const r of data ?? []) out.set(String(r.lead_id), r as unknown as Before);
  }
  return out;
}

/** The pages that have a dataset (Settings). */
export async function datasets(userId: string): Promise<Map<string, string>> {
  const { data } = await feederDb().from("lq_settings").select("page_id, dataset_id").eq("user_id", userId);
  return new Map((data ?? []).map((r) => [String(r.page_id), String(r.dataset_id)]));
}

/** Not qualified never replaces a real status: only a lead with none (or already Not qualified) gets it. */
const canBeNotQualified = (b: Before | undefined) => !b || b.status === "Not qualified";

/**
 * Reads the file, matches it to the seller's leads and builds the preview.
 * Nothing is saved to Meta; the plan (no personal data) is stored for Approve.
 */
export async function buildPlan(userId: string, text: string, coverage: Coverage, answers: Answers, now = new Date()): Promise<{ plan: Plan; orders: number } | { problem: string }> {
  const file = readOrders(text);
  if (file.problem) return { problem: file.problem };
  // The seller's answers for statuses the file uses that Retexia doesn't know.
  const orders = file.orders
    .filter((o) => answers.statuses[o.status] !== "skip")
    .map((o) => (answers.statuses[o.status] ? { ...o, status: AS_FILE[answers.statuses[o.status]!]! } : o));
  const since = new Date(new Date(coverage.from).getTime() - LOOKBACK_DAYS * 86_400_000).toISOString();
  const got = await asSeller(userId, () => sellerLeads(userId, since));
  // The file's product names as the catalogue's product ids, so "Joint Pain Relief  Plus +  30ml" is the form's product.
  const idxs = indexes(got.products);
  const asId = (name: string) => {
    const id = resolveName(name, idxs);
    return id ? String(id) : productKey(name);
  };
  const keyed = { ...file, orders: orders.map((o) => ({ ...o, product: o.product ? asId(o.product) : "" })), products: [...new Set(orders.map((o) => o.product).filter(Boolean).map(asId))] };
  keyed.unknownStatuses = file.unknownStatuses.filter((s) => !answers.statuses[s]);
  const confirmed = Object.fromEntries(Object.entries(answers.confirmed).filter(([, v]) => v));
  const out: Outcome = match(keyed, got.leads, coverage, now, confirmed);
  // A damaged phone the seller said is nobody's: not asked again.
  out.review = out.review.filter((r) => !(r.kind === "damaged_phone" && answers.confirmed[String(r.row)] === ""));

  const ids = [...out.decisions.map((d) => d.lead), ...out.notQualified];
  const before = await known(userId, ids);
  const rows: PlanRow[] = [];
  const row = (d: Pick<Decision, "lead" | "status" | "flags" | "invoices">) => {
    const b = before.get(d.lead);
    const m = got.meta.get(d.lead)!;
    const ev = eventsFor(d.lead, b ?? null, d.status, now, m.created, b ? b.changes + 1 : 1);
    const tooOld = !b && now.getTime() - new Date(m.created).getTime() > 7 * 86_400_000;
    rows.push({ lead: d.lead, status: d.status, before: b?.status ?? null, events: ev.map((e) => e.event_name), flags: d.flags, invoices: d.invoices, saved_only: tooOld });
  };
  for (const d of out.decisions) row(d);
  for (const id of out.notQualified) if (canBeNotQualified(before.get(id))) row({ lead: id, status: "Not qualified", flags: [], invoices: [] });

  const inPlan = new Set([...rows.map((r) => r.lead), ...out.repeats, ...out.review.flatMap((r) => ("leads" in r ? r.leads : "lead" in r && r.lead ? [r.lead] : []))]);
  const leads = Object.fromEntries([...inPlan].map((id) => [id, got.meta.get(id)!]).filter(([, m]) => m));
  const ds = await datasets(userId);
  const missingDataset = [...new Set(rows.filter((r) => r.events.length && !r.saved_only).map((r) => got.meta.get(r.lead)?.page_id).filter((p): p is string => Boolean(p) && !ds.has(p!)))];
  return {
    orders: file.orders.length,
    plan: {
      rows,
      repeats: out.repeats,
      // The phone digits of a damaged number are not kept.
      review: out.review.map((r) => (r.kind === "damaged_phone" ? { ...r, tail: "" } : r)),
      askAgain: out.askAgain,
      notQualified: rows.filter((r) => r.status === "Not qualified").length,
      leads,
      statuses: Object.fromEntries(file.unknownStatuses.map((s) => [s, answers.statuses[s] ?? ""])),
      products: file.products,
      unknown: keyed.unknownStatuses,
      problems: got.problems,
      missingDataset,
    },
  };
}

export const countsOf = (p: Plan) => ({
  leads: p.rows.length,
  converted: p.rows.filter((r) => r.status === "Converted").length,
  intake: p.rows.filter((r) => r.status === "Intake").length,
  lost: p.rows.filter((r) => r.status === "Lost").length,
  not_qualified: p.notQualified,
  events: p.rows.filter((r) => !r.saved_only).reduce((s, r) => s + r.events.length, 0),
  review: p.review.length,
  unchanged: p.rows.filter((r) => !r.events.length).length,
});

/**
 * Approve: the statuses are saved and the events made (each once: event_id is unique),
 * then sent. Not qualified leads are left out when over half would be, unless the seller said yes again.
 */
export async function approvePlan(userId: string, uploadId: string, notQualifiedOk: boolean, now = new Date()) {
  const db = feederDb();
  const { data: up } = await db.from("lq_uploads").select("id, state, plan").eq("user_id", userId).eq("id", uploadId).maybeSingle();
  if (!up) return { ok: false, message: "That upload isn't there any more." };
  if (up.state !== "preview") return { ok: false, message: "This upload was already approved." };
  const plan = up.plan as Plan;
  if (plan.unknown.length) return { ok: false, message: "Tell Retexia what the unknown statuses mean first." };
  const ds = await datasets(userId);
  const rows = plan.rows.filter((r) => r.status !== "Not qualified" || !plan.askAgain || notQualifiedOk);
  const need = [...new Set(rows.filter((r) => r.events.length && !r.saved_only).map((r) => plan.leads[r.lead]?.page_id).filter((p): p is string => Boolean(p) && !ds.has(p!)))];
  if (need.length) return { ok: false, message: "Add the dataset for every Page in Settings first." };

  // Fresh: another upload may have changed a lead since the preview.
  const before = await known(userId, rows.map((r) => r.lead));
  const leadRows: Record<string, unknown>[] = [];
  const events: Record<string, unknown>[] = [];
  for (const r of rows) {
    const m = plan.leads[r.lead];
    if (!m) continue;
    const b = before.get(r.lead);
    if (r.status === "Not qualified" && !canBeNotQualified(b)) continue;
    // Status changes so far: part of each event's id, so a real change back (Lost → Converted) is a new event.
    const changes = b ? b.changes + (b.status !== r.status ? 1 : 0) : r.status === "Intake" ? 0 : 1;
    const ev: Planned[] = eventsFor(r.lead, b ?? null, r.status, now, m.created, changes);
    const firstSeen = b?.first_seen_at ?? now.toISOString();
    const tooOld = new Date(firstSeen).getTime() - new Date(m.created).getTime() > 7 * 86_400_000;
    leadRows.push({
      user_id: userId,
      lead_id: r.lead,
      page_id: m.page_id,
      form_id: m.form_id,
      ad_id: m.ad_id,
      product_id: m.product_id,
      product_name: m.product_name,
      lead_created_at: m.created,
      first_seen_at: firstSeen,
      status: r.status,
      status_since: b && b.status === r.status ? undefined : now.toISOString(),
      changes,
      intake_sent: Boolean(b?.intake_sent) || ev.some((e) => e.event_name === "Intake"),
      flags: r.flags,
      last_upload_id: uploadId,
      updated_at: now.toISOString(),
    });
    if (tooOld) continue;
    for (const e of ev) events.push({ user_id: userId, upload_id: uploadId, lead_id: r.lead, dataset_id: ds.get(m.page_id)!, event_name: e.event_name, event_time: new Date(e.event_time * 1000).toISOString(), event_id: e.event_id });
  }
  for (let i = 0; i < leadRows.length; i += 500) {
    const { error } = await db.from("lq_leads").upsert(leadRows.slice(i, i + 500).map((x) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined))), { onConflict: "user_id,lead_id" });
    if (error) return { ok: false, message: `Saving the statuses failed: ${error.message}` };
  }
  for (let i = 0; i < events.length; i += 500) {
    const { error } = await db.from("lq_events").upsert(events.slice(i, i + 500), { onConflict: "user_id,event_id", ignoreDuplicates: true });
    if (error) return { ok: false, message: `Saving the events failed: ${error.message}` };
  }
  await db.from("lq_uploads").update({ state: "approved", approved_at: now.toISOString() }).eq("id", uploadId).eq("user_id", userId);
  const sent = await sendEvents(userId, { upload: uploadId });
  return { ok: true, message: `${leadRows.length} lead statuses saved. ${sent.sent} events sent to Meta${sent.failed ? `, ${sent.failed} failed (Try again below)` : ""}${sent.old ? `, ${sent.old} too old for Meta` : ""}.` };
}

type EventRow = { id: number; lead_id: string; dataset_id: string; event_name: Status; event_time: string; event_id: string; attempts: number };

/** The events JSON with lead ids as plain digits: Meta wants a number, and JavaScript would round one this long. */
const eventsJson = (rows: EventRow[]) =>
  JSON.stringify(rows.map((r) => capiEvent({ lead: r.lead_id, event_name: r.event_name, event_time: Math.floor(new Date(r.event_time).getTime() / 1000), event_id: r.event_id }))).replace(/"lead_id":"(\d{5,25})"/g, '"lead_id":$1');

async function post(dataset: string, rows: EventRow[]) {
  const r = await gateway({ action: "meta", method: "POST", path: `${dataset}/events`, params: { data: eventsJson(rows) } }, 60_000);
  const body = r.body as { events_received?: number; error?: { message?: string; error_user_msg?: string } } | null;
  return { ok: r.ok && (body?.events_received ?? 0) === rows.length, network: Boolean(r.network), problem: r.ok ? null : String(body?.error?.error_user_msg || body?.error?.message || "Meta refused the events").slice(0, 300) };
}

/**
 * Sends the waiting events (or, with retry, the failed ones too), in batches per dataset.
 * A batch Meta refuses is sent again one by one, so one bad event never holds back the others.
 */
export async function sendEvents(userId: string, opts: { upload?: string; retry?: boolean; ids?: number[] } = {}, now = new Date()) {
  const db = feederDb();
  let q = db.from("lq_events").select("id, lead_id, dataset_id, event_name, event_time, event_id, attempts").eq("user_id", userId).in("state", opts.retry ? ["waiting", "failed"] : ["waiting"]).order("id").limit(5000);
  if (opts.upload) q = q.eq("upload_id", opts.upload);
  if (opts.ids?.length) q = q.in("id", opts.ids);
  const { data } = await q;
  const all = (data ?? []) as EventRow[];
  const mark = async (rows: EventRow[], state: "sent" | "failed" | "too_old", problem: string | null) => {
    for (const r of rows) await db.from("lq_events").update({ state, problem, attempts: r.attempts + 1, sent_at: state === "sent" ? now.toISOString() : null }).eq("id", r.id).eq("user_id", userId);
  };
  const old = all.filter((r) => !sendable({ lead: r.lead_id, event_name: r.event_name, event_id: r.event_id, event_time: Math.floor(new Date(r.event_time).getTime() / 1000) }, now));
  await mark(old, "too_old", "Over 7 days old: Meta no longer takes it.");
  const ready = all.filter((r) => !old.includes(r));
  let sent = 0;
  let failed = 0;
  const byDataset = new Map<string, EventRow[]>();
  for (const r of ready) byDataset.set(r.dataset_id, [...(byDataset.get(r.dataset_id) ?? []), r]);
  for (const [dataset, rows] of byDataset) {
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      const r = await asSeller(userId, () => post(dataset, batch));
      if (r.ok) {
        await mark(batch, "sent", null);
        sent += batch.length;
        continue;
      }
      if (r.network) {
        await mark(batch, "failed", "Retexia couldn't reach Meta. Try again.");
        failed += batch.length;
        continue;
      }
      for (const one of batch) {
        const s = batch.length === 1 ? r : await asSeller(userId, () => post(dataset, [one]));
        await mark([one], s.ok ? "sent" : "failed", s.ok ? null : s.problem);
        if (s.ok) sent++;
        else failed++;
      }
    }
  }
  return { sent, failed, old: old.length };
}

// --- results --------------------------------------------------------------------------

export type ResultRow = { key: string; product: string; ad_id: string | null; ad_name: string | null; leads: number; converted: number; lost: number; not_qualified: number; intake: number; spend: number | null };

/** Leads, Converted, Lost and Not qualified by product and ad, with spend (Scale's daily numbers) and cost per Converted order. */
export async function results(userId: string, days = 30): Promise<{ byProduct: ResultRow[]; byAd: ResultRow[] }> {
  const db = feederDb();
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data: leads } = await db.from("lq_leads").select("ad_id, product_name, status").eq("user_id", userId).gte("lead_created_at", since).limit(20000);
  const rows = leads ?? [];
  const ads = [...new Set(rows.map((r) => r.ad_id).filter(Boolean))] as string[];
  const spend = new Map<string, number>();
  const names = new Map<string, string>();
  for (let i = 0; i < ads.length; i += 300) {
    const part = ads.slice(i, i + 300);
    const [{ data: d }, { data: o }] = await Promise.all([
      db.from("scale_daily").select("ad_id, spend").eq("user_id", userId).in("ad_id", part).gte("day", since.slice(0, 10)).limit(20000),
      db.from("scale_objects").select("id, name").eq("user_id", userId).eq("level", "ad").in("id", part),
    ]);
    for (const r of d ?? []) spend.set(String(r.ad_id), (spend.get(String(r.ad_id)) ?? 0) + Number(r.spend ?? 0));
    for (const r of o ?? []) names.set(String(r.id), String(r.name ?? ""));
  }
  const group = (keyOf: (r: (typeof rows)[number]) => string, make: (r: (typeof rows)[number]) => Omit<ResultRow, "leads" | "converted" | "lost" | "not_qualified" | "intake" | "spend">) => {
    const m = new Map<string, ResultRow & { _ads: Set<string> }>();
    for (const r of rows) {
      const k = keyOf(r);
      const g = m.get(k) ?? { ...make(r), leads: 0, converted: 0, lost: 0, not_qualified: 0, intake: 0, spend: null, _ads: new Set<string>() };
      g.leads++;
      if (r.status === "Converted") g.converted++;
      else if (r.status === "Lost") g.lost++;
      else if (r.status === "Not qualified") g.not_qualified++;
      else g.intake++;
      if (r.ad_id) g._ads.add(String(r.ad_id));
      m.set(k, g);
    }
    return [...m.values()]
      .map(({ _ads, ...g }) => ({ ...g, spend: _ads.size && [..._ads].some((a) => spend.has(a)) ? [..._ads].reduce((s, a) => s + (spend.get(a) ?? 0), 0) : null }))
      .sort((a, b) => b.leads - a.leads);
  };
  return {
    byProduct: group((r) => String(r.product_name ?? "Unknown product"), (r) => ({ key: String(r.product_name ?? "Unknown product"), product: String(r.product_name ?? "Unknown product"), ad_id: null, ad_name: null })),
    byAd: group((r) => String(r.ad_id ?? "none"), (r) => ({ key: String(r.ad_id ?? "none"), product: String(r.product_name ?? ""), ad_id: r.ad_id ? String(r.ad_id) : null, ad_name: r.ad_id ? (names.get(String(r.ad_id)) ?? null) : null })),
  };
}
