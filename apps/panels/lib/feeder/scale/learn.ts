/**
 * Scale learns from the seller's own past ads (feeder.retexia.com/scale/winners). Pure: the
 * pages, the clock and the tests (scripts/test-scale.mjs) use it. Money is LKR.
 *
 *   lives       every ad's whole stored history (up to 90 days), its product, format and first days
 *   top         the overall winners across all ad accounts (cost per result, steadied by volume)
 *   products    which products bring results under the target, and the chance a new ad for one wins
 *   model       from the first 2 days of past ads (clicks, cost of a click, first results, format,
 *               product) to whether they became winners; checked on the past ads it learned from
 *   traits      what the winners have in common (video or photo, Sinhala or English, short text …)
 *   learnedPauses  new ads that start like the seller's past losers (only when the model has been right)
 */
import { addDays, localDay, rateOf, rs, type Account, type Day, type Obj, type PastAction, type ScaleSettings, type Suggestion } from "./rules";

export type Product = { id: number; name: string; aliases: string[] };

// ---------------------------------------------------------------------------------------
// Which product an ad sells
// ---------------------------------------------------------------------------------------
const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .split(" ")
    .filter((w) => w.length >= 3 && !/\d/.test(w));

/** Words in many product names that say nothing about which product it is. */
const GENERIC = new Set(["care", "relief", "plus", "cream", "serum", "tablet", "tablets", "capsule", "capsules", "original", "natural", "herbal", "pack", "combo", "balm", "spray", "powder", "room", "perfume", "new", "best", "offer", "ayurvedic", "ayurveda"]);

/**
 * The product an ad's names point to: rarer words count more ("Arthritis" beats "Ayora"). At
 * least half the product's weight must be there, or a word only that product has ("Diabetic"),
 * and clearly more than the runner-up. An alias found in the text wins outright.
 */
export function productMatcher(products: readonly Product[]) {
  const df = new Map<string, number>();
  const sets = products.map((p) => new Set(words(p.name)));
  for (const s of sets) for (const w of s) df.set(w, (df.get(w) ?? 0) + 1);
  const weight = (w: string) => Math.log(1 + products.length / (df.get(w) ?? 1));
  const aliases = products.map((p) => p.aliases.map((a) => a.trim().toLowerCase()).filter((a) => a.length >= 3));
  return (text: string): Product | null => {
    const lower = text.toLowerCase();
    const have = new Set(words(text));
    let best: { p: Product; score: number } | null = null;
    let second = 0;
    products.forEach((p, i) => {
      const score = aliases[i]!.some((a) => lower.includes(a))
        ? 1
        : (() => {
            const all = [...sets[i]!];
            const total = all.reduce((t, w) => t + weight(w), 0);
            const part = total ? all.filter((w) => have.has(w)).reduce((t, w) => t + weight(w), 0) / total : 0;
            const own = all.some((w) => have.has(w) && df.get(w) === 1 && w.length >= 4 && !GENERIC.has(w));
            return own ? Math.max(part, 0.6) : part;
          })();
      if (!best || score > best.score) {
        second = best?.score ?? 0;
        best = { p, score };
      } else if (score > second) second = score;
    });
    const b = best as { p: Product; score: number } | null;
    return b && b.score >= 0.5 && b.score - second >= 0.15 ? b.p : null;
  };
}

// ---------------------------------------------------------------------------------------
// Each ad's life
// ---------------------------------------------------------------------------------------
export type Tot = { spend: number; results: number; impressions: number; link_clicks: number; cost: number | null; ctr: number | null };
const tot = (rows: readonly Day[], rate: number): Tot => {
  let spend = 0, results = 0, impressions = 0, link_clicks = 0;
  for (const r of rows) {
    spend += (Number(r.spend) || 0) * rate;
    results += (Number(r.leads) || 0) + (Number(r.msgs) || 0);
    impressions += Number(r.impressions) || 0;
    link_clicks += Number(r.link_clicks) || 0;
  }
  spend = Math.round(spend * 100) / 100;
  return { spend, results, impressions, link_clicks, cost: results ? spend / results : null, ctr: impressions ? link_clicks / impressions : null };
};

export type Outcome = "winner" | "loser" | "open";
export type Traits = { sinhala: boolean; short: boolean; price: boolean; emoji: boolean };
export type AdLife = {
  id: string;
  account_id: string;
  account: string | null;
  name: string;
  campaign_id: string | null;
  adset_id: string | null;
  campaign: string | null;
  product_id: number | null;
  product: string | null;
  thumb: string | null;
  format: string | null;
  active: boolean;
  /** Facebook's status, when Scale has the ad stored (only then can it be duplicated). */
  status: string | null;
  created: string | null;
  first_day: string;
  /** Days it spent. */
  days: number;
  life: Tot;
  /** The chosen window (last n full days). */
  win: Tot;
  /** Its first 2 days with spend, when they're in the stored days (null: it started before them). */
  early: Tot | null;
  outcome: Outcome;
  /** What it brings: WhatsApp chats or form leads. */
  brings: "chats" | "leads" | null;
  traits: Traits | null;
  orders: number;
};

const SINHALA = /[඀-෿]/;
/** A price: "Rs 2,500", "රු. 2500", "2500/=", "2,500 LKR" (රු alone is also a syllable, as in රුදාව). */
const PRICE = /(\brs\.?\s*\d|රු\.?\s*\d|\d[\d,]{2,}\s*(\/=|lkr\b|rs\b))/i;
const EMOJI = /\p{Extended_Pictographic}/u;
export function traitsOf(body: string | null | undefined): Traits | null {
  if (!body || !body.trim()) return null;
  return { sinhala: SINHALA.test(body), short: body.trim().length <= 150, price: PRICE.test(body), emoji: EMOJI.test(body) };
}

/** Winner: 3+ results at or under the target. Judged once it had a fair chance (3× target spent, 5 results, or it's off after 1× target). */
export function outcomeOf(life: Tot, target: number, active: boolean): Outcome {
  const judged = life.spend >= 3 * target || life.results >= 5 || (!active && life.spend >= target);
  if (!judged) return "open";
  return life.results >= 3 && life.cost !== null && life.cost <= target ? "winner" : "loser";
}

export type LifeInput = {
  accounts: Account[];
  objects: Obj[];
  days: Day[];
  products?: Product[];
  /** Ad id → product id, from Autopublish launches (sure); names are matched for the rest. */
  links?: Map<string, number>;
  orders?: Map<string, { orders: number }>;
};

/** Every ad that spent in the stored days, with its life, its window (last `n` full days) and its first days. */
export function lives(input: LifeInput, s: ScaleSettings, now = new Date(), n = 30): AdLife[] {
  const byId = new Map(input.objects.map((o) => [o.id, o]));
  const acc = new Map(input.accounts.map((a) => [a.account_id, a]));
  const products = input.products ?? [];
  const productById = new Map(products.map((p) => [p.id, p]));
  const match = productMatcher(products);
  const on = (o: Obj | undefined) => o?.effective_status === "ACTIVE";
  const live = (o: Obj) => on(o) && (on(byId.get(o.campaign_id ?? "")) || !byId.has(o.campaign_id ?? "")) && (on(byId.get(o.adset_id ?? "")) || !byId.has(o.adset_id ?? ""));

  const rows = new Map<string, Day[]>();
  const firstOf = new Map<string, string>();
  for (const d of input.days) {
    const list = rows.get(d.ad_id) ?? [];
    list.push(d);
    rows.set(d.ad_id, list);
    const f = firstOf.get(d.account_id);
    if (!f || d.day < f) firstOf.set(d.account_id, d.day);
  }

  const out: AdLife[] = [];
  for (const [adId, list] of rows) {
    const spent = list.filter((d) => (Number(d.spend) || 0) > 0 || (Number(d.impressions) || 0) > 0).sort((a, b) => a.day.localeCompare(b.day));
    if (!spent.length) continue;
    const first = spent[0]!;
    const o = byId.get(adId);
    const a = acc.get(first.account_id);
    const rate = rateOf(s, a?.currency ?? "LKR");
    const tz = a?.timezone ?? "Asia/Colombo";
    const today = localDay(now, tz);
    const from = addDays(today, -n);
    const camp = byId.get(o?.campaign_id ?? first.campaign_id ?? "");
    const set = byId.get(o?.adset_id ?? first.adset_id ?? "");
    const life = tot(spent, rate);
    const active = o ? live(o) : false;
    // Its real first days are stored only if it started inside the stored days.
    const created = o?.created_time ? localDay(new Date(o.created_time), tz) : null;
    const startKnown = created ? first.day <= addDays(created, 3) && created >= (firstOf.get(first.account_id) ?? created) : first.day > (firstOf.get(first.account_id) ?? first.day);
    const product =
      (input.links?.get(adId) !== undefined ? productById.get(input.links.get(adId)!) : undefined) ??
      // The most specific name first: the ad, then its ad set, then its campaign (which may name several products).
      [[o?.name, o?.title], [set?.name], [camp?.name]].reduce<Product | null>((found, names) => found ?? (names.some(Boolean) ? match(names.filter(Boolean).join(" · ")) : null), null);
    const leads = spent.reduce((t, d) => t + (Number(d.leads) || 0), 0);
    const msgs = spent.reduce((t, d) => t + (Number(d.msgs) || 0), 0);
    out.push({
      id: adId,
      account_id: first.account_id,
      account: a?.name ?? null,
      name: o?.name ?? `Ad ${adId}`,
      campaign_id: o?.campaign_id ?? first.campaign_id,
      adset_id: o?.adset_id ?? first.adset_id,
      campaign: camp?.name ?? null,
      product_id: product?.id ?? null,
      product: product?.name ?? null,
      thumb: o?.thumbnail_url ?? null,
      format: o?.format && o.format !== "other" ? o.format : null,
      active,
      status: o ? (o.effective_status ?? o.status ?? null) : null,
      created: o?.created_time ?? null,
      first_day: first.day,
      days: spent.length,
      life,
      win: tot(spent.filter((d) => d.day >= from && d.day < today), rate),
      early: startKnown ? tot(spent.slice(0, 2), rate) : null,
      outcome: outcomeOf(life, s.target, active),
      brings: leads + msgs ? (msgs >= leads ? "chats" : "leads") : null,
      traits: traitsOf(o?.body),
      orders: input.orders?.get(adId)?.orders ?? 0,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------------------
// The overall winners
// ---------------------------------------------------------------------------------------
/** Cost per result, steadied: 3 "results at the target" are added, so 2 lucky results don't beat 40 good ones. */
export const steady = (t: Tot, target: number) => (t.spend + 3 * target) / (t.results + 3);

export type TopAd = AdLife & { rank: number; under: boolean };
/** The best ads of all watched ad accounts in the window: 2+ results, cheapest steadied cost first. */
export function top(all: readonly AdLife[], s: ScaleSettings, n = 10): TopAd[] {
  return all
    .filter((a) => a.win.results >= 2)
    .sort((a, b) => steady(a.win, s.target) - steady(b.win, s.target) || b.win.results - a.win.results)
    .slice(0, n)
    .map((a, i) => ({ ...a, rank: i + 1, under: a.win.cost !== null && a.win.cost <= s.target }));
}

// ---------------------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------------------
export type ProductOutlook = "grow" | "promising" | "costly" | "early";
export type ProductStat = {
  id: number | null;
  name: string;
  ads: number;
  live: number;
  win: Tot;
  judged: number;
  winners: number;
  /** Chance a new ad for it becomes a winner (its own past, pulled toward the seller's average while it has few ads). */
  chance: number;
  orders: number;
  outlook: ProductOutlook;
};

const add = (a: Tot, b: Tot): Tot => {
  const spend = a.spend + b.spend, results = a.results + b.results, impressions = a.impressions + b.impressions, link_clicks = a.link_clicks + b.link_clicks;
  return { spend, results, impressions, link_clicks, cost: results ? spend / results : null, ctr: impressions ? link_clicks / impressions : null };
};
const ZERO: Tot = { spend: 0, results: 0, impressions: 0, link_clicks: 0, cost: null, ctr: null };

export function baseRate(all: readonly AdLife[]) {
  const judged = all.filter((a) => a.outcome !== "open");
  return (judged.filter((a) => a.outcome === "winner").length + 1) / (judged.length + 2);
}

/** Products by what they bring in the window; ads with no product matched are "Other ads". */
export function products(all: readonly AdLife[], s: ScaleSettings): ProductStat[] {
  const base = baseRate(all);
  const groups = new Map<string, AdLife[]>();
  for (const a of all) {
    const k = a.product_id === null ? "" : String(a.product_id);
    groups.set(k, [...(groups.get(k) ?? []), a]);
  }
  return [...groups.entries()]
    .map(([k, ads]): ProductStat => {
      const win = ads.reduce((t, a) => add(t, a.win), ZERO);
      const judged = ads.filter((a) => a.outcome !== "open");
      const winners = judged.filter((a) => a.outcome === "winner").length;
      const chance = (winners + 2 * base) / (judged.length + 2);
      const outlook: ProductOutlook =
        win.cost !== null && win.cost <= s.target && win.results >= 10 ? "grow"
        : win.cost !== null && win.cost <= s.target ? "promising"
        : win.spend >= 3 * s.target && (win.cost === null || win.cost > 1.3 * s.target) ? "costly"
        : "early";
      return { id: k ? Number(k) : null, name: k ? (ads[0]?.product ?? "Product") : "Other ads", ads: ads.length, live: ads.filter((a) => a.active).length, win, judged: judged.length, winners, chance, orders: ads.reduce((t, a) => t + a.orders, 0), outlook };
    })
    .filter((p) => p.win.spend > 0 || p.live > 0)
    .sort((a, b) => Number(a.id === null) - Number(b.id === null) || steady(a.win, s.target) - steady(b.win, s.target));
}

// ---------------------------------------------------------------------------------------
// The model: first days → winner?
// ---------------------------------------------------------------------------------------
type Feature = "ctr" | "cpc" | "first" | "format" | "brings";
type Bins = { ctr: [number, number] | null; cpc: [number, number] | null; first: [number, number] | null };
type Counts = Record<Feature, Map<string, { w: number; l: number }>>;

/** At least this many judged ads (with their first days) and 3 of each kind before Scale predicts. */
export const MIN_JUDGED = 12;

const cuts = (vals: number[]): [number, number] | null => {
  if (vals.length < 6) return null;
  const v = [...vals].sort((a, b) => a - b);
  return [v[Math.floor(v.length / 3)]!, v[Math.floor((2 * v.length) / 3)]!];
};
const bin = (v: number | null, c: [number, number] | null) => (v === null || c === null ? "none" : v < c[0] ? "low" : v < c[1] ? "mid" : "high");

/** The numbers of an ad's first days the model reads. first = results per target's worth of spend (1 = at the target). */
function signals(a: AdLife, target: number) {
  const e = a.early!;
  return {
    ctr: e.impressions >= 200 && e.ctr !== null ? e.ctr : null,
    cpc: e.link_clicks >= 3 ? e.spend / e.link_clicks : null,
    first: e.spend >= 0.3 * target ? (e.results * target) / e.spend : null,
  };
}

export type Model = {
  ready: boolean;
  judged: number;
  winners: number;
  /** Leave-one-out: how often it was right on the seller's past ads. */
  right: number;
  checked: number;
  bins: Bins;
  counts: Counts;
  base: number;
  /** Per product: judged, winners. */
  byProduct: Map<number, { n: number; w: number }>;
  /** What the winners' first days looked like (for the explanations). */
  winnersAvg: { ctr: number | null; cpc: number | null };
};

function featuresOf(a: AdLife, m: Pick<Model, "bins">, target: number): Record<Feature, string> {
  const x = signals(a, target);
  return { ctr: bin(x.ctr, m.bins.ctr), cpc: bin(x.cpc, m.bins.cpc), first: bin(x.first, m.bins.first), format: a.format ?? "none", brings: a.brings ?? "none" };
}

function count(train: readonly AdLife[], bins: Bins, target: number): Counts {
  const c: Counts = { ctr: new Map(), cpc: new Map(), first: new Map(), format: new Map(), brings: new Map() };
  for (const a of train) {
    const f = featuresOf(a, { bins }, target);
    for (const k of Object.keys(c) as Feature[]) {
      const v = c[k].get(f[k]) ?? { w: 0, l: 0 };
      if (a.outcome === "winner") v.w++;
      else v.l++;
      c[k].set(f[k], v);
    }
  }
  return c;
}

const avg = (v: number[]) => (v.length ? v.reduce((t, x) => t + x, 0) / v.length : null);

/** Learns from the judged ads whose first days are stored. */
export function learn(all: readonly AdLife[], s: ScaleSettings): Model {
  const train = all.filter((a) => a.outcome !== "open" && a.early && a.early.spend > 0);
  const t = s.target;
  const sig = train.map((a) => signals(a, t));
  const bins: Bins = {
    ctr: cuts(sig.map((x) => x.ctr).filter((x): x is number => x !== null)),
    cpc: cuts(sig.map((x) => x.cpc).filter((x): x is number => x !== null)),
    first: cuts(sig.map((x) => x.first).filter((x): x is number => x !== null)),
  };
  const winners = train.filter((a) => a.outcome === "winner");
  const byProduct = new Map<number, { n: number; w: number }>();
  for (const a of all.filter((x) => x.outcome !== "open" && x.product_id !== null)) {
    const v = byProduct.get(a.product_id!) ?? { n: 0, w: 0 };
    v.n++;
    if (a.outcome === "winner") v.w++;
    byProduct.set(a.product_id!, v);
  }
  const m: Model = {
    ready: train.length >= MIN_JUDGED && winners.length >= 3 && train.length - winners.length >= 3,
    judged: train.length,
    winners: winners.length,
    right: 0,
    checked: 0,
    bins,
    counts: count(train, bins, t),
    base: baseRate(all),
    byProduct,
    winnersAvg: {
      ctr: avg(winners.map((a) => signals(a, t).ctr).filter((x): x is number => x !== null)),
      cpc: avg(winners.map((a) => signals(a, t).cpc).filter((x): x is number => x !== null)),
    },
  };
  if (m.ready) {
    // Check it on each past ad, learning from all the others.
    for (const a of train.slice(0, 400)) {
      const rest = train.filter((x) => x !== a);
      const restW = rest.filter((x) => x.outcome === "winner").length;
      const bp = new Map(m.byProduct);
      if (a.product_id !== null) {
        const v = bp.get(a.product_id)!;
        bp.set(a.product_id, { n: v.n - 1, w: v.w - (a.outcome === "winner" ? 1 : 0) });
      }
      const p = chance(a, { ...m, counts: count(rest, bins, t), winners: restW, judged: rest.length, byProduct: bp }, t).p;
      m.checked++;
      if ((p >= 0.5) === (a.outcome === "winner")) m.right++;
    }
  }
  return m;
}

const BINS_OF: Record<Feature, number> = { ctr: 4, cpc: 4, first: 4, format: 4, brings: 3 };

/** Chance this ad becomes a winner, and the signal that weighed most. */
export function chance(a: AdLife, m: Model, target: number): { p: number; why: Feature | "product"; lift: number } {
  const W = m.winners, L = m.judged - m.winners;
  const prod = a.product_id !== null ? m.byProduct.get(a.product_id) : undefined;
  const prior = prod && prod.n ? (prod.w + 2 * m.base) / (prod.n + 2) : m.base;
  let logit = Math.log(prior / (1 - prior));
  let why: Feature | "product" = "product";
  let strongest = prod && prod.n >= 3 ? Math.abs(Math.log(prior / (1 - prior)) - Math.log(m.base / (1 - m.base))) : 0;
  let lift = logit;
  const f = featuresOf(a, m, target);
  for (const k of Object.keys(f) as Feature[]) {
    if (f[k] === "none") continue;
    const c = m.counts[k].get(f[k]) ?? { w: 0, l: 0 };
    const part = Math.log((c.w + 1) / (W + BINS_OF[k])) - Math.log((c.l + 1) / (L + BINS_OF[k]));
    logit += part;
    if (Math.abs(part) > strongest) {
      strongest = Math.abs(part);
      why = k;
      lift = part;
    }
  }
  return { p: 1 / (1 + Math.exp(-logit)), why, lift };
}

/** A chance as the seller reads it: never a sure 0% or 100%. */
export const shownPct = (p: number) => Math.min(95, Math.max(5, Math.round(p * 100)));

export type Prediction = { ad: AdLife; p: number; label: "likely_winner" | "either" | "likely_costly"; because: string };

/** A sentence about the signal that weighed most. */
function because(a: AdLife, why: Feature | "product", m: Model, target: number): string {
  const x = signals(a, target);
  const e = a.early!;
  switch (why) {
    case "ctr":
      return `${((x.ctr ?? 0) * 100).toFixed(1)}% of people clicked in its first days${m.winnersAvg.ctr !== null ? ` (your winners: ${(m.winnersAvg.ctr * 100).toFixed(1)}%)` : ""}`;
    case "cpc":
      return `a click cost ${rs(x.cpc)} in its first days${m.winnersAvg.cpc !== null ? ` (your winners: ${rs(m.winnersAvg.cpc)})` : ""}`;
    case "first":
      return e.results ? `its first results came at ${rs(e.spend / e.results)} each` : `no result yet after ${rs(e.spend)}`;
    case "format": {
      const c = m.counts.format.get(a.format ?? "none") ?? { w: 0, l: 0 };
      return `${a.format === "video" ? "video" : a.format === "carousel" ? "carousel" : "photo"} ads won ${c.w} of ${c.w + c.l} times for you`;
    }
    case "brings": {
      const c = m.counts.brings.get(a.brings ?? "none") ?? { w: 0, l: 0 };
      return `${a.brings === "chats" ? "WhatsApp chat" : "lead form"} ads won ${c.w} of ${c.w + c.l} times for you`;
    }
    default: {
      const v = a.product_id !== null ? m.byProduct.get(a.product_id) : undefined;
      return v ? `${a.product}: ${v.w} of ${v.n} past ads became winners` : "your past ads";
    }
  }
}

/** The running ads still being judged: will they win? */
export function predict(all: readonly AdLife[], m: Model, s: ScaleSettings): Prediction[] {
  if (!m.ready) return [];
  return all
    .filter((a) => a.active && a.outcome === "open" && a.early && a.early.impressions >= 200)
    .map((a) => {
      const c = chance(a, m, s.target);
      return { ad: a, p: c.p, label: c.p >= 0.6 ? ("likely_winner" as const) : c.p <= 0.3 ? ("likely_costly" as const) : ("either" as const), because: because(a, c.why, m, s.target) };
    })
    .sort((a, b) => b.p - a.p);
}

// ---------------------------------------------------------------------------------------
// What the winners have in common
// ---------------------------------------------------------------------------------------
export type Trait = { title: string; better: string; worse: string; cost: number; vs: number; n: number; vsN: number; winners: number; sentence: string };

export function traits(all: readonly AdLife[], s: ScaleSettings): Trait[] {
  const judged = all.filter((a) => a.outcome !== "open");
  const pairs: [string, string, string, (a: AdLife) => boolean | null][] = [
    ["Format", "Video ads", "photo ads", (a) => (a.format === "video" ? true : a.format === "image" ? false : null)],
    ["Language", "Sinhala text", "English text", (a) => (a.traits ? a.traits.sinhala : null)],
    ["Text length", "Short text (150 letters or less)", "longer text", (a) => (a.traits ? a.traits.short : null)],
    ["Price", "Text with the price", "text without a price", (a) => (a.traits ? a.traits.price : null)],
    ["Emoji", "Text with emoji", "text without emoji", (a) => (a.traits ? a.traits.emoji : null)],
    ["What it brings", "WhatsApp chat ads", "lead form ads", (a) => (a.brings === "chats" ? true : a.brings === "leads" ? false : null)],
  ];
  const out: Trait[] = [];
  for (const [title, yes, no, test] of pairs) {
    const a = judged.filter((x) => test(x) === true);
    const b = judged.filter((x) => test(x) === false);
    if (a.length < 3 || b.length < 3) continue;
    const ta = a.reduce((t, x) => add(t, x.life), ZERO);
    const tb = b.reduce((t, x) => add(t, x.life), ZERO);
    if (ta.spend < 2 * s.target || tb.spend < 2 * s.target || ta.cost === null || tb.cost === null) continue;
    const [g, gT, gLabel, o, oT, oLabel] = ta.cost <= tb.cost ? [a, ta, yes, b, tb, no] : [b, tb, cap(no), a, ta, yes.toLowerCase()];
    if (gT.cost! > 0.85 * oT.cost!) continue;
    const winners = g.filter((x) => x.outcome === "winner").length;
    out.push({
      title, better: gLabel, worse: oLabel, cost: gT.cost!, vs: oT.cost!, n: g.length, vsN: o.length, winners,
      sentence: `${gLabel}: ${rs(gT.cost)} a result (${g.length} ads, ${winners} winners) against ${rs(oT.cost)} for ${oLabel} (${o.length} ads).`,
    });
  }
  return out.sort((x, y) => x.cost / x.vs - y.cost / y.vs);
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** A few plain next steps from what Scale learned. */
export function advice(prods: readonly ProductStat[], tr: readonly Trait[], s: ScaleSettings): string[] {
  const out: string[] = [];
  const known = prods.filter((p) => p.id !== null);
  const grow = known.filter((p) => p.outlook === "grow" || p.outlook === "promising").sort((a, b) => b.chance - a.chance)[0];
  if (grow) out.push(`Put more into ${grow.name}: ${rs(grow.win.cost)} a result${grow.judged ? `, and ${grow.winners} of its ${grow.judged} judged ads became winners` : ""}. New ads for it have the best chance (${shownPct(grow.chance)}%).`);
  const costly = known.filter((p) => p.outlook === "costly").sort((a, b) => b.win.spend - a.win.spend)[0];
  if (costly) out.push(`${costly.name} costs ${costly.win.cost !== null ? `${rs(costly.win.cost)} a result` : `${rs(costly.win.spend)} with no result`} (target ${rs(s.target)}). Try a new video or a new first line before spending more on it.`);
  if (tr[0]) out.push(`What works for you: ${tr[0].sentence} Make your next ads that way.`);
  return out;
}

// ---------------------------------------------------------------------------------------
// Acting on it: pause new ads that start like the seller's past losers
// ---------------------------------------------------------------------------------------
/** Scale only acts on its learning when it was right this often on past ads. */
export const TRUST = 0.7;

export function trusted(m: Model) {
  return m.ready && m.checked >= 10 && m.right / m.checked >= TRUST;
}

export function learnedPauses(all: readonly AdLife[], m: Model, s: ScaleSettings, ctx: { objects: Obj[]; actions: PastAction[]; already: Suggestion[]; now: Date }): Suggestion[] {
  if (!s.rules.learn || !s.rules.pause_ad || !trusted(m)) return [];
  const skip = new Set(s.skip);
  const paused = new Set(ctx.already.filter((x) => x.kind === "pause").map((x) => x.object_id));
  const out: Suggestion[] = [];
  const pausedIn = new Map<string, number>();
  for (const x of ctx.already.filter((y) => y.kind === "pause" && y.level === "ad")) {
    const set = ctx.objects.find((o) => o.id === x.object_id)?.adset_id ?? "";
    pausedIn.set(set, (pausedIn.get(set) ?? 0) + 1);
  }
  for (const pr of predict(all, m, s)) {
    const a = pr.ad;
    if (pr.p > 0.15 || paused.has(a.id) || skip.has(a.campaign_id ?? "")) continue;
    if (a.life.spend < 1.5 * s.target || (a.life.results > 0 && (a.life.cost ?? 0) <= 2 * s.target)) continue;
    // The seller switched it back on lately: leave it.
    const back = ctx.actions.some((x) => x.object_id === a.id && x.kind === "resume" && x.status === "done" && ctx.now.getTime() - new Date(x.done_at ?? x.created_at).getTime() < 7 * 86_400_000);
    if (back) continue;
    const others = ctx.objects.filter((o) => o.level === "ad" && o.adset_id === a.adset_id && o.effective_status === "ACTIVE").length - (pausedIn.get(a.adset_id ?? "") ?? 0);
    if (others <= 1) continue;
    pausedIn.set(a.adset_id ?? "", (pausedIn.get(a.adset_id ?? "") ?? 0) + 1);
    out.push({
      kind: "pause", rule: "early_loser", level: "ad", object_id: a.id, account_id: a.account_id, object_name: a.name,
      reason: `Ads that start like this one rarely come good for you: ${pr.because}. ${rs(a.life.spend)} spent, ${a.life.results ? `${a.life.results} result${a.life.results > 1 ? "s" : ""} at ${rs(a.life.cost)} each` : "no result yet"}. Scale's learning was right on ${m.right} of ${m.checked} of your past ads. The other ads in this ad set keep running.`,
      before: { status: "ACTIVE" }, after: { status: "PAUSED" },
      score: 55,
      auto: s.mode === "auto" && s.auto.pause,
    });
  }
  return out;
}
