import { NextResponse, type NextRequest } from "next/server";
import { getFeeder } from "@/lib/feeder/access";
import { colomboDate, rewriteCsv } from "@/lib/feeder/courier";
import { courierProducts, mySetup, productsForWorker } from "@/lib/feeder/data";
import { pullLeads, savePulls, type Pulled } from "@/lib/feeder/bulk/facebook";
import { readUnknown, resolveName } from "@/lib/feeder/bulk/match";
import { indexes, knownForms, productOfForm, withNames } from "@/lib/feeder/bulk/resolve";
import { isWindow } from "@/lib/feeder/bulk/leads-csv";
import { toolFor } from "@/lib/feeder/tools";

/**
 * Feeder → Bulk import (v1 and v2). The signed-in customer's lead files and, for
 * v2, their CRM Google Sheet links go to the n8n worker (FEEDER_N8N_URL, header
 * X-Retexia-Key = FEEDER_N8N_KEY) in one request: fields "facebook", "tiktok"
 * (files), "crm_links" (JSON list) and "products" (JSON: the Feeder products
 * with this customer's form names and prices, from Supabase). Its "Collect sources" step reads the
 * sheets, the same as the n8n form, and the single courier CSV comes straight
 * back as a download. Nothing is stored: files only pass through.
 *
 * Form fields: v1 "files" (Facebook .xls/.csv); v2 "facebook", "tiktok" (files),
 * "crm" (Google Sheet links), and "fb_form" (Instant Form ids) + "fb_window"
 * ("new" | "1" | "3" | "7"): Retexia reads those forms' leads from Facebook itself and
 * sends them as Leads Center CSVs. Only after the courier file comes back does it remember
 * the newest lead of each form (feeder.lead_pulls), so the next build takes only new ones.
 *
 * MetaFlow (metaflow.retexia.com): the worker gets only the customer's own products (item_code =
 * their SKU), and the file it sends back is rewritten into their own columns (bulk_columns).
 */
export const maxDuration = 180;
const MAX_FORMS = 200;

const MAX_FILES = 30;
const MAX_TOTAL = 4 * 1024 * 1024;
const MAX_SHEETS = 20;
const FACEBOOK = /\.(xls|csv)$/i;
const TIKTOK = /\.(xlsx|csv)$/i;

const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
const fail = (status: number, error: string) => json({ ok: false, error }, status);
const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();

/** A Google Sheet link (the worker reads it as CSV): docs.google.com/spreadsheets/… only. */
const sheetLink = (link: string) => /^https:\/\/docs\.google\.com\/spreadsheets\/d\/(e\/)?[\w-]{20,}/.test(link);

export async function POST(request: NextRequest) {
  const feeder = await getFeeder();
  if (!feeder) return fail(401, "Please sign in again.");
  if (!feeder.packages.some((p) => p.owned && toolFor(p.slug) === "bulk-import-v2")) return fail(403, "Bulk create isn't part of your packages.");
  const { brand } = feeder;
  // The worker's fixes say "feeder.retexia.com → My products": on MetaFlow it's here.
  const here = (t: string) => (brand.ownProducts ? t.replace(/feeder\.retexia\.com/g, brand.host) : t);

  const url = process.env.FEEDER_N8N_URL?.trim();
  if (!url) return fail(503, "Bulk import is being set up. Please try again later.");

  const form = await request.formData().catch(() => null);
  const files = (name: string) => (form?.getAll(name) ?? []).filter((f): f is File => f instanceof File && f.size > 0);
  const v1 = files("files");
  const facebook = files("facebook");
  const tiktok = files("tiktok");
  const links = [...new Set((form?.getAll("crm") ?? []).map((l) => String(l).trim()).filter(Boolean))];
  const formIds = [...new Set((form?.getAll("fb_form") ?? []).map((f) => String(f).trim()).filter((f) => /^\d{5,25}$/.test(f)))];
  const period = String(form?.get("fb_window") ?? "new");
  if (formIds.length > MAX_FORMS) return fail(400, `Up to ${MAX_FORMS} Instant Forms at a time.`);
  if (formIds.length && !isWindow(period)) return fail(400, "Pick which leads to take from Facebook.");

  const fb = [...v1, ...facebook];
  const all = [...fb, ...tiktok];
  if (!all.length && !links.length && !formIds.length) return fail(400, "Add at least one lead file, CRM sheet link or Instant Form.");
  if (all.length > MAX_FILES) return fail(400, `Up to ${MAX_FILES} files at a time.`);
  if (links.length > MAX_SHEETS) return fail(400, `Up to ${MAX_SHEETS} CRM sheets at a time.`);
  if (fb.some((f) => !FACEBOOK.test(f.name))) return fail(400, "Facebook lead files must be .xls or .csv, as downloaded.");
  if (tiktok.some((f) => !TIKTOK.test(f.name))) return fail(400, "TikTok lead files must be .xlsx or .csv, as downloaded.");
  if (all.reduce((s, f) => s + f.size, 0) > MAX_TOTAL) return fail(413, "These files are over 4 MB together. Build the CSV in two goes.");

  const bad = links.map((l, i) => (sheetLink(l) ? null : `CRM sheet ${i + 1}: this isn't a Google Sheet link (docs.google.com/spreadsheets/…).`)).filter((p): p is string => Boolean(p));
  if (bad.length) return json({ ok: false, problems: bad }, 422);

  // The customer's products (Supabase "feeder"): every Feeder product with their form names and prices.
  // Without it (schema not exposed yet) the worker falls back to its Products Google Sheet.
  // MetaFlow: only their own products, never the sheet (it holds Feeder's).
  const products = await productsForWorker(feeder.user.id, brand.space).catch((e) => {
    console.error("[feeder] products", e);
    return null;
  });
  if (brand.ownProducts && !products?.length) return json({ ok: false, problems: ["Add your products first (My products), with the names of your lead forms for each."] }, 422);
  const list = products ?? [];
  const idxs = indexes(list);
  const byId = new Map(list.map((p) => [Number(p.product_id), p]));
  const byCode = new Map(list.map((p) => [p.product_ID_Feeder.toLowerCase(), p]));

  // Instant Forms: their leads straight from Facebook, as the CSVs Leads Center would give. A form whose
  // product Retexia knows (picked before, made by Autopublish, its ads, or its name) carries that product's item code.
  let pulled: Pulled = { files: [], problems: [], leads: 0 };
  if (formIds.length && isWindow(period)) {
    const known = list.length ? await knownForms(feeder.user.id).catch((e) => (console.error("[feeder] known forms", e), null)) : null;
    const codeOf = known ? (f: { id: string; name: string }, leads: { ad_id?: string }[]) => {
      const id = productOfForm(f, leads.map((l) => l.ad_id), known, idxs);
      return id ? byId.get(id)?.product_ID_Feeder ?? null : null;
    } : undefined;
    try {
      pulled = await pullLeads(feeder.user.id, formIds, period, undefined, codeOf);
    } catch (e) {
      return fail(502, e instanceof Error && /0059/.test(e.message) ? e.message : "Retexia couldn't read your Instant Forms just now. Please try again.");
    }
    if (!pulled.files.length && !all.length && !links.length) {
      const none = period === "new" ? "No new leads on these forms since your last courier file." : "No leads on these forms in this period.";
      return json({ ok: false, problems: [none, ...pulled.problems] }, 422);
    }
  }

  const started = Date.now();
  const send = (names: Map<string, number>, timeout: number) => {
    const out = new FormData();
    for (const f of fb) out.append("facebook", f, f.name);
    for (const p of pulled.files) out.append("facebook", p.file, p.file.name);
    for (const f of tiktok) out.append("tiktok", f, f.name);
    if (links.length) out.append("crm_links", JSON.stringify(links));
    if (list.length) out.append("products", JSON.stringify(withNames(list, names)));
    return fetch(url, {
      method: "POST",
      headers: { "x-retexia-key": process.env.FEEDER_N8N_KEY?.trim() ?? "" },
      body: out,
      signal: AbortSignal.timeout(timeout),
      cache: "no-store",
    });
  };

  // Up to two goes: when every form name the worker didn't know is one Retexia can place (the same
  // form with another date as one of theirs), it builds again with those names, without asking.
  let names = new Map<string, number>();
  for (let go = 0; go < 2; go++) {
    let res: Response;
    try {
      res = await send(names, go === 0 ? 110_000 : Math.max(20_000, 170_000 - (Date.now() - started)));
    } catch (e) {
      return fail(504, e instanceof Error && e.name === "TimeoutError" ? "Building the file took too long. Try fewer files or sheets at a time." : "The Feeder worker didn't answer. Please try again in a minute.");
    }

    const type = res.headers.get("content-type") ?? "";
    if (res.ok && !type.includes("json")) {
      // The courier file is made: these leads are done (the next "new" build starts after them).
      await savePulls(feeder.user.id, pulled.files).catch((e) => console.error("[feeder] lead pulls", e));
      const name = /filename="?([^";]+)"?/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "orders.csv";
      // MetaFlow: the file in the customer's own columns (unchanged when they kept the standard ones).
      let body: BodyInit | null = res.body;
      if (brand.ownProducts) {
        const [setup, own] = await Promise.all([mySetup(feeder.user.id), courierProducts(feeder.user.id)]);
        body = rewriteCsv(await res.text(), setup.customer?.bulk_columns ?? null, own, colomboDate());
      }
      return new NextResponse(body, {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="${name.replace(/"/g, "")}"`,
          "x-feeder-orders": res.headers.get("x-feeder-orders") ?? "",
          "x-feeder-summary": here(res.headers.get("x-feeder-summary") ?? ""),
          "x-feeder-facebook": formIds.length ? encodeURIComponent(JSON.stringify({ leads: pulled.leads, forms: pulled.files.length, problems: pulled.problems.slice(0, 10) })) : "",
          "cache-control": "no-store",
        },
      });
    }
    const answer = (await res.json().catch(() => null)) as { ok?: boolean; problems?: unknown } | null;
    if (!answer || !Array.isArray(answer.problems) || !answer.problems.length) {
      if (res.status === 404) return fail(502, "Bulk import is being set up (the worker isn't switched on). Please try again later.");
      return fail(502, `The Feeder worker couldn't build the file (${res.status}). Please try again.`);
    }

    const { unknown, rest } = readUnknown(answer.problems.map(String));
    const placed = new Map(unknown.map((u) => [u.form, list.length ? resolveName(u.form, idxs) : null]));
    const sure = unknown.length > 0 && [...placed.values()].every((id) => id !== null);
    if (go === 0 && sure && !rest.length) {
      names = new Map([...placed].map(([n, id]) => [n, id!]));
      continue;
    }

    // Ask once: which product is each of these forms? (Picked products are saved, then it builds again.)
    const fromFile = new Map(pulled.files.map((p) => [p.file.name, p.form]));
    // The ones Retexia could place come pre-picked: one press saves them all and builds the file.
    const asks = unknown
      .map((u) => {
        const form = u.file ? fromFile.get(u.file) : undefined;
        const code = (c: string | null) => (c ? byCode.get(c.toLowerCase()) : undefined);
        const guess = placed.get(u.form) ?? code(u.suggestion)?.product_id ?? code(u.options[0] ?? null)?.product_id ?? null;
        return {
          form: u.form,
          orders: u.orders,
          file: u.file,
          form_id: form?.id ?? null,
          page_id: form?.page_id ?? null,
          suggestion: guess === null ? null : Number(guess),
          several: u.options.length > 1,
        };
      });
    const choices = asks.length ? list.map((p) => ({ id: Number(p.product_id), code: p.product_ID_Feeder, name: p.product_name })).sort((a, b) => a.name.localeCompare(b.name)) : [];
    return json({ ok: false, problems: [...rest.map((p) => here(plain(p))).filter(Boolean), ...pulled.problems], unknown: asks, choices }, 422);
  }
  return fail(502, "The Feeder worker couldn't build the file. Please try again.");
}
