/**
 * Bulk create: which product a lead form is for, decided by Retexia before the courier file is
 * built, so a new dated copy of a form ("Pet Shampoo 12/09-1") never stops the file.
 *
 * Pure (no server imports): used by the bulk-import route and run in scripts/test-bulk-match.mjs.
 *
 *   norm()     the worker's own exact key (capitals, spaces, punctuation, "- Copy 2" don't matter);
 *   baseKey()  the same without dates and ad numbers: "Pet Shampoo 12/09-1", "Pet Shampoo 10/10",
 *              "Pet Shampoo - Ad no 01- 12/02" are all "pet shampoo". A name whose base is the base of
 *              exactly one product's name, alias or form name is that product;
 *   readUnknown()  the worker's "not a product name / more than one product" problems as data, so
 *              the panel can ask once ("which product?") instead of showing an error.
 */

export type MatchProduct = { id: number; code: string; name: string; names: string[] };
export type Unknown = {
  form: string;
  orders: number;
  file: string | null;
  /** The worker's closest product (its item code), or one of several when the name is on more than one. */
  suggestion: string | null;
  /** Several of their products have this name: these item codes. */
  options: string[];
};

/** "Kinoki Detox Foot Pads - Copy 2" → "Kinoki Detox Foot Pads" (as the worker). */
export const cleanForm = (s: string) =>
  String(s ?? "")
    // eslint-disable-next-line no-control-regex -- control characters are what this removes
    .replace(/[\u0000-\u001f\u007f$]/g, " ")
    .replace(/(\s*[-–_]?\s*\bcopy\b(\s*\d+)?)+\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();

/** The worker's exact key: "Aloevera 1340 - Copy", "ALOEVERA 1340", "aloevera  1340." → "aloevera 1340". */
export const norm = (s: string) =>
  cleanForm(String(s ?? "").normalize("NFC").replace(/[\u200b-\u200d\u2060\ufeff]/g, ""))
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Dates and ad numbers sellers add to a copied form: 12/11, 12/09-1, 12.11, 2026-12-11, Ad no 01, Ad 2, v2. */
const NOISE = [
  /\b20\d{2}[-/.]\d{1,2}[-/.]\d{1,2}\b/g,
  /\b\d{1,2}\s*[/.]\s*\d{1,2}(?:\s*[/.]\s*\d{2,4})?(?:\s*[-_]\s*\d{1,2})?\b/g,
  /\bad\s*(?:no\.?|number|#)?\s*\d{1,3}\b/gi,
  /\bv\s?\d{1,2}\b/gi,
];

/** A name without its dates and ad numbers ("" when nothing is left). */
export function baseKey(s: string) {
  let t = cleanForm(String(s ?? "").normalize("NFC").replace(/[\u200b-\u200d\u2060\ufeff]/g, ""));
  for (const r of NOISE) t = t.replace(r, " ");
  return norm(t);
}

/** Every key a product answers to: its name, aliases and form names, exact and without dates. */
export function indexOf(products: MatchProduct[]) {
  const exact = new Map<string, Set<number>>();
  const base = new Map<string, Set<number>>();
  const put = (m: Map<string, Set<number>>, k: string, id: number) => {
    if (!k) return;
    if (!m.has(k)) m.set(k, new Set());
    m.get(k)!.add(id);
  };
  for (const p of products) {
    for (const n of [p.name, ...p.names]) {
      put(exact, norm(n), p.id);
      put(base, baseKey(n), p.id);
    }
  }
  return { exact, base };
}

export type MatchIndex = ReturnType<typeof indexOf>;

/**
 * The product a form name is for, when Retexia is sure. The indexes are asked in order (the
 * seller's own form names first, then every product name and alias), the exact name before the
 * name without dates: the first step where exactly one product has it decides. Two products at a
 * step = not sure (the seller picks).
 */
export function resolveName(name: string, idxs: MatchIndex[]): number | null {
  const n = norm(name);
  const k = baseKey(name);
  // The exact name first (as the worker: their form names, then every name), then the same name without dates.
  const steps: [Map<string, Set<number>>, string][] = [...idxs.map((i) => [i.exact, n] as [Map<string, Set<number>>, string]), ...(k.length >= 3 ? idxs.map((i) => [i.base, k] as [Map<string, Set<number>>, string]) : [])];
  for (const [m, key] of steps) {
    const hit = m.get(key);
    if (hit?.size === 1) return [...hit][0]!;
    if (hit && hit.size > 1) return null;
  }
  return null;
}

const unescape = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

const HEAD = /^Product <b>"(.+?)"<\/b> \((\d+) orders?(?: in (.+?))?\): (.*)$/s;

/**
 * The worker's problems, split: the product ones (which the seller answers by picking a product)
 * and everything else (shown as before). The worker writes them; see "Build Courier CSV".
 */
export function readUnknown(problems: string[]): { unknown: Unknown[]; rest: string[] } {
  const unknown: Unknown[] = [];
  const rest: string[] = [];
  for (const p of problems) {
    const m = HEAD.exec(String(p));
    const tail = m?.[4] ?? "";
    const none = /not a product name, alias or form name|not found in|no confident match/.test(tail);
    const several = /more than one product|matches several products/.test(tail);
    if (!m || (!none && !several) || /this file has no form or product column/.test(tail)) {
      rest.push(p);
      continue;
    }
    // "(product 437)" / "(product VCS-30)": the item code the worker shows.
    const codes = [...tail.matchAll(/\(product ([^)]+)\)/g)].map((x) => unescape(x[1]!.trim()));
    unknown.push({
      form: unescape(m[1]!),
      orders: Number(m[2]),
      file: m[3] ? unescape(m[3]) : null,
      suggestion: none ? (codes[0] ?? null) : null,
      options: several ? codes : [],
    });
  }
  return { unknown, rest };
}

/** A product as the worker gets it (data.ts productsForWorker): names are " | " separated. */
export type WorkerLike = { product_id: string; product_ID_Feeder: string; product_name: string; form_names: string; aliases: string };

const split = (s: string) => s.split(" | ").map((x) => x.trim()).filter(Boolean);

/** Their form names first, then every product name, alias and form name. */
export function indexes(list: WorkerLike[]): MatchIndex[] {
  const own = indexOf(list.map((p) => ({ id: Number(p.product_id), code: p.product_ID_Feeder, name: "", names: split(p.form_names) })));
  const all = indexOf(list.map((p) => ({ id: Number(p.product_id), code: p.product_ID_Feeder, name: p.product_name, names: [...split(p.form_names), ...split(p.aliases)] })));
  return [own, all];
}

/**
 * The worker's product list with these form names added to their products (and taken off any
 * other product), so the worker finds each one exactly.
 */
export function withNames<T extends WorkerLike>(list: T[], names: Map<string, number>): T[] {
  if (!names.size) return list;
  const keys = new Map([...names].map(([n, id]) => [norm(n), { n, id }]));
  return list.map((p) => {
    const id = Number(p.product_id);
    const before = split(p.form_names);
    const kept = before.filter((f) => {
      const k = keys.get(norm(f));
      return !k || k.id === id;
    });
    const add = [...keys.values()].filter((k) => k.id === id && !kept.some((f) => norm(f) === norm(k.n))).map((k) => k.n);
    return add.length || kept.length !== before.length ? { ...p, form_names: [...kept, ...add].join(" | ") } : p;
  });
}
