/**
 * What the owner's 👍 and 👎 teach Lami. Pure code, so it can be tested without a database.
 *
 * A vote with a reason changes only that part: "the colours" never blames the idea. A vote without a
 * reason is about the whole style. Nothing here costs money: it only steers what the art director may choose.
 */
export type Vote = { v: 1 | -1; why: string[] };
/** What the art director wrote down about one picture (the workflow sends it back with the picture). */
export type Look = { world?: string; scene?: string; colours?: string[]; letters?: string; tone?: string; idea?: string };
export type Rated = { rating: Vote; look: Look | null; headline: string };

export const LIKED = { look: ["The whole style", "මුළු ස්ටයිල් එකම"], idea: ["The idea", "අදහස"], colours: ["The colours", "පාට"], letters: ["The letters", "අකුරු"], clear: ["Easy to read", "කියවන්න ලේසියි"] } as const;
export const DISLIKED = {
  look: ["Not my style", "මගේ ස්ටයිල් එක නෙවෙයි"], idea: ["Weak idea", "අදහස මදි"], colours: ["The colours", "පාට"], letters: ["The letters", "අකුරු"], busy: ["Too much in it", "දේවල් වැඩියි"], fake: ["Looks fake", "බොරු ගතියක්"],
  product: ["My product looks wrong", "මගේ බඩුව වෙනස්"], words: ["Wrong words", "වචන වැරදියි"],
} as const;
export const whyKeys = (v: number) => Object.keys(v > 0 ? LIKED : DISLIKED);

/** Only a real vote with known reasons, whatever is in the database. */
export function voteOf(x: unknown): Vote | null {
  const r = x as { v?: unknown; why?: unknown } | null;
  if (r?.v !== 1 && r?.v !== -1) return null;
  return { v: r.v, why: Array.isArray(r.why) ? whyKeys(r.v).filter((k) => (r.why as unknown[]).includes(k)) : [] };
}

type Score = Record<string, number>;
export type Taste = {
  worlds: Score; letters: Score; tones: Score; ideas: Score;
  /** Main colours the owner did not like. */
  colours: string[];
  /** Things to do better on every post: busy, fake, product, words. */
  better: string[];
  loved: { scene: string; world: string; headline: string; why: string[] }[];
  not: { scene: string; world: string; headline: string; why: string[] }[];
  /** Looks that many shops did not like. Only names of looks, never whose they are. */
  weak: string[];
};

const FIX = ["busy", "fake", "product", "words"];
/** rows: this shop's own votes, newest first. */
export function tasteOf(rows: Rated[], weak: string[] = []): Taste | null {
  if (!rows.length && !weak.length) return null;
  const t: Taste = { worlds: {}, letters: {}, tones: {}, ideas: {}, colours: [], better: [], loved: [], not: [], weak };
  const add = (to: Score, k: string | undefined, n: number) => { if (k) to[k] = (to[k] ?? 0) + n; };
  for (const [n, { rating: { v, why }, look, headline }] of rows.entries()) {
    const has = (k: string) => why.includes(k);
    if (has("look") || !why.length) add(t.worlds, look?.world, v * (why.length ? 2 : 1));
    if (has("idea")) add(t.ideas, look?.idea, v);
    if (has("letters")) add(t.letters, look?.letters, v);
    if (has("colours")) { if (v > 0) add(t.tones, look?.tone, 1); else if (look?.colours?.[0] && t.colours.length < 4 && !t.colours.includes(look.colours[0])) t.colours.push(look.colours[0]); }
    // Old mistakes are forgotten: only the last 12 votes ask for something better.
    if (n < 12) for (const k of FIX) if (v < 0 && has(k) && !t.better.includes(k)) t.better.push(k);
    const list = v > 0 ? t.loved : t.not;
    if (look?.scene && list.length < 3) list.push({ scene: look.scene.slice(0, 180), world: look.world ?? "", headline: headline.slice(0, 80), why });
  }
  return t;
}

/** Looks most shops dislike. It needs 10 votes from 3 shops, so one person can't decide for everybody. */
export function weakLooks(rows: { shop_id: string; rating: unknown; look: Look | null }[]): string[] {
  const all = new Map<string, { up: number; down: number; shops: Set<string> }>();
  for (const r of rows) {
    const vote = voteOf(r.rating), world = r.look?.world;
    if (!vote || !world || (vote.why.length && !vote.why.includes("look"))) continue;
    const x = all.get(world) ?? { up: 0, down: 0, shops: new Set<string>() };
    if (vote.v > 0) x.up++; else x.down++;
    x.shops.add(r.shop_id);
    all.set(world, x);
  }
  return [...all].filter(([, x]) => x.up + x.down >= 10 && x.shops.size >= 3 && x.down / (x.up + x.down) > 0.65).map(([k]) => k);
}
