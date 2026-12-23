/**
 * Scale's rules (feeder.retexia.com/scale). Pure: the clock, the buttons, the pages and the
 * tests (scripts/test-scale.mjs) all use this file. No "server-only" here.
 *
 * Everything is judged against the seller's target cost per lead (LKR; default Rs 100).
 * Scale works on lead campaigns (Instant Forms / website leads): a result = a lead, and a lead
 * campaign's WhatsApp chats don't count (onlyChannel). WhatsApp chat campaigns: coming soon.
 * Days are the ad account's own days (its time zone); "today" only counts for budget_full.
 *
 *   budget_up     an ad set (or a campaign with its own budget) under target for 3 days, and yesterday too:
 *                 +20% (at most once in 48 hours, never above the cap)
 *   budget_full   most of the daily budget spent (90% yesterday or 85% today) at or under target with
 *                 2+ leads: +20% (at most once in 24 hours), it is running out of money while cheap
 *   budget_down   over target for 3 days: -20% (not below the minimum)
 *   pause_adset   7 days of spend at 4x target with no results, or at 2x target per result
 *   pause_ad      an ad that spent 3x target with no result (or far worse than its ad set), never the last ad
 *   duplicate     a winning ad (5+ leads in 7 days at 70% of target) into a fresh ad set; also an ad
 *                 off to a cheap start (2+ leads in the last 3 days at 60% of target), even while
 *                 learning; at half the target or less, 2 copies
 *   fatigue       an ad people have seen too often: clicks fall and the cost rises (make a new creative)
 *   stop_loss     (optional) today already spent 2x target with nothing: pause until tomorrow
 *   quiet         (optional) pause during the hours chosen in Settings, back on after
 * New ad sets and ads are left alone for 72 hours (Facebook's learning), except the no-result pause.
 */

export type Level = "campaign" | "adset" | "ad";
export type Kind = "budget_up" | "budget_down" | "budget_set" | "pause" | "resume" | "duplicate" | "fatigue";
export type Rule = "budget_up" | "budget_full" | "budget_down" | "pause_adset" | "pause_ad" | "duplicate" | "fatigue" | "stop_loss" | "quiet" | "early_loser" | "seller";

export type ScaleSettings = {
  /** Target cost per result, LKR. */
  target: number;
  mode: "suggest" | "auto";
  /** Budget change per step, %. */
  step: number;
  /** A winner costs at most this % of the target (3 days). */
  winner: number;
  /** Over this % of the target (3 days): lower the budget. */
  loser: number;
  /** Over this % of the target (7 days): pause. */
  kill: number;
  /** Results in the last 3 days before a budget goes up. */
  min_results: number;
  /** Highest daily budget Scale sets on one ad set / campaign, LKR (null = no cap). */
  max_budget: number | null;
  /** All daily budgets Scale manages together, LKR (null = no cap). */
  daily_cap: number | null;
  /** Lowest daily budget Scale lowers to, LKR. */
  min_budget: number;
  /** Hours between two budget changes on one ad set. */
  cooldown_h: number;
  /** Hours a new ad set / ad is left to learn. */
  learn_h: number;
  /** learn = pause new ads that start like the seller's past losers (learn.ts), once Scale has learned enough. */
  rules: Record<"budget_up" | "budget_down" | "pause_adset" | "pause_ad" | "duplicate" | "fatigue" | "learn", boolean>;
  /** What Auto mode may do without asking. */
  auto: Record<"budget_up" | "budget_down" | "pause" | "duplicate", boolean>;
  stop_loss: boolean;
  quiet: { on: boolean; from: number; to: number };
  /** LKR for 1 unit of an ad account's currency when it isn't LKR (e.g. 1 USD = 300). */
  fx: number;
  /** Ad accounts Scale watches (empty = every connected one). */
  accounts: string[];
  /** Campaigns Scale never touches. */
  skip: string[];
};

export const DEFAULTS: ScaleSettings = {
  target: 100,
  mode: "suggest",
  step: 20,
  winner: 80,
  loser: 130,
  kill: 200,
  min_results: 3,
  max_budget: 5000,
  daily_cap: null,
  min_budget: 500,
  cooldown_h: 48,
  learn_h: 72,
  rules: { budget_up: true, budget_down: true, pause_adset: true, pause_ad: true, duplicate: true, fatigue: true, learn: true },
  auto: { budget_up: true, budget_down: true, pause: true, duplicate: false },
  stop_loss: false,
  quiet: { on: false, from: 0, to: 6 },
  fx: 300,
  accounts: [],
  skip: [],
};

const num = (v: unknown, d: number, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== null && v !== "" ? Math.min(hi, Math.max(lo, n)) : d;
};
const optNum = (v: unknown, d: number | null, lo: number, hi: number) => (v === null ? null : v === undefined ? d : num(v, d ?? lo, lo, hi));
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(String).filter((x) => /^\d{5,25}$/.test(x)))].slice(0, 200) : []);

/** The saved settings, cleaned (anything missing or odd = the default). */
export function readSettings(raw: unknown): ScaleSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rules = (r.rules ?? {}) as Record<string, unknown>;
  const auto = (r.auto ?? {}) as Record<string, unknown>;
  const quiet = (r.quiet ?? {}) as Record<string, unknown>;
  const s: ScaleSettings = {
    target: num(r.target, DEFAULTS.target, 1, 1_000_000),
    mode: r.mode === "auto" ? "auto" : "suggest",
    step: Math.round(num(r.step, DEFAULTS.step, 5, 50)),
    winner: Math.round(num(r.winner, DEFAULTS.winner, 30, 100)),
    loser: Math.round(num(r.loser, DEFAULTS.loser, 100, 300)),
    kill: Math.round(num(r.kill, DEFAULTS.kill, 120, 500)),
    min_results: Math.round(num(r.min_results, DEFAULTS.min_results, 1, 50)),
    max_budget: optNum(r.max_budget, DEFAULTS.max_budget, 100, 10_000_000),
    daily_cap: optNum(r.daily_cap, DEFAULTS.daily_cap, 100, 100_000_000),
    min_budget: num(r.min_budget, DEFAULTS.min_budget, 50, 1_000_000),
    cooldown_h: Math.round(num(r.cooldown_h, DEFAULTS.cooldown_h, 24, 168)),
    learn_h: Math.round(num(r.learn_h, DEFAULTS.learn_h, 24, 168)),
    rules: {
      budget_up: bool(rules.budget_up, true),
      budget_down: bool(rules.budget_down, true),
      pause_adset: bool(rules.pause_adset, true),
      pause_ad: bool(rules.pause_ad, true),
      duplicate: bool(rules.duplicate, true),
      fatigue: bool(rules.fatigue, true),
      learn: bool(rules.learn, true),
    },
    auto: { budget_up: bool(auto.budget_up, true), budget_down: bool(auto.budget_down, true), pause: bool(auto.pause, true), duplicate: bool(auto.duplicate, false) },
    stop_loss: bool(r.stop_loss, false),
    quiet: { on: bool(quiet.on, false), from: Math.round(num(quiet.from, 0, 0, 23)), to: Math.round(num(quiet.to, 6, 0, 23)) },
    fx: num(r.fx, DEFAULTS.fx, 0.01, 100_000),
    accounts: ids(r.accounts),
    skip: ids(r.skip),
  };
  if (s.kill <= s.loser) s.kill = s.loser + 20;
  if (s.winner >= s.loser) s.winner = Math.max(30, s.loser - 20);
  if (s.quiet.from === s.quiet.to) s.quiet.on = false;
  if (s.max_budget !== null && s.max_budget < s.min_budget) s.max_budget = s.min_budget;
  return s;
}

// ---------------------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------------------
export type Account = { account_id: string; name: string | null; currency: string; timezone: string };
export type Obj = {
  id: string;
  account_id: string;
  level: Level;
  campaign_id: string | null;
  adset_id: string | null;
  name: string | null;
  status: string | null;
  effective_status: string | null;
  objective?: string | null;
  daily_budget: number | null;
  lifetime_budget: number | null;
  frequency_7d: number | null;
  created_time: string | null;
  thumbnail_url?: string | null;
  body?: string | null;
  title?: string | null;
  /** An ad's format (video / image / carousel / other), when known. */
  format?: string | null;
};
export type Day = {
  account_id: string;
  ad_id: string;
  adset_id: string | null;
  campaign_id: string | null;
  day: string;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  link_clicks: number;
  leads: number;
  msgs: number;
};
export type PastAction = { object_id: string; kind: Kind; rule: string; status: string; created_at: string; done_at: string | null; after: Record<string, unknown> };

export type Suggestion = {
  kind: Kind;
  rule: Rule;
  level: Level;
  object_id: string;
  account_id: string;
  object_name: string | null;
  reason: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  score: number;
  /** Auto mode (or an opt-in rule like quiet hours) applies it without asking. */
  auto: boolean;
};

export type Stats = { spend: number; impressions: number; reach: number; link_clicks: number; results: number; leads: number; msgs: number; cost: number | null; ctr: number | null };

export function sumStats(rows: readonly Day[]): Stats {
  let spend = 0, impressions = 0, reach = 0, link_clicks = 0, leads = 0, msgs = 0;
  for (const r of rows) {
    spend += Number(r.spend) || 0;
    impressions += Number(r.impressions) || 0;
    reach += Number(r.reach) || 0;
    link_clicks += Number(r.link_clicks) || 0;
    leads += Number(r.leads) || 0;
    msgs += Number(r.msgs) || 0;
  }
  const results = leads + msgs;
  return { spend: round2(spend), impressions, reach, link_clicks, results, leads, msgs, cost: results ? round2(spend / results) : null, ctr: impressions ? link_clicks / impressions : null };
}
const round2 = (n: number) => Math.round(n * 100) / 100;

// ---- days and hours in the ad account's time zone ----
function parts(now: Date, tz: string) {
  let f: Intl.DateTimeFormat;
  try {
    f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  } catch {
    f = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  }
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour) % 24, min: Number(p.minute) };
}
/** Today's date (YYYY-MM-DD) in this time zone. */
export function localDay(now: Date, tz: string) {
  const p = parts(now, tz);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}
export const localHour = (now: Date, tz: string) => parts(now, tz).h;
export function addDays(day: string, n: number) {
  const t = Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}
/** The next time it is hh:00 in this time zone (never now). */
export function nextLocal(now: Date, tz: string, hour: number): Date {
  const p = parts(now, tz);
  const offset = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - Math.floor(now.getTime() / 60_000) * 60_000;
  let t = Date.UTC(p.y, p.m - 1, p.d, hour, 0) - offset;
  if (t <= now.getTime()) t += 86_400_000;
  return new Date(t);
}
/** 0 = Monday … 6 = Sunday. */
export const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export type Windows = { today: Stats; y: Stats; d3: Stats; d7: Stats; p7: Stats; d30: Stats; life: Stats };
/** Today, yesterday, the last 3 / 7 full days, the 7 days before those, 30 days, everything stored. */
export function windows(rows: readonly Day[], today: string): Windows {
  const within = (from: number, to: number) => rows.filter((r) => r.day >= addDays(today, -from) && r.day <= addDays(today, -to));
  return {
    today: sumStats(rows.filter((r) => r.day === today)),
    y: sumStats(within(1, 1)),
    d3: sumStats(within(3, 1)),
    d7: sumStats(within(7, 1)),
    p7: sumStats(within(14, 8)),
    d30: sumStats(within(30, 1)),
    life: sumStats(rows),
  };
}

// ---- lead campaigns and chat campaigns ----
/** Lead campaigns (Instant Forms, website leads) or chat campaigns (WhatsApp / Messenger). */
export type Channel = "leads" | "chats";
const LEAD_OBJECTIVES = new Set(["OUTCOME_LEADS", "LEAD_GENERATION"]);
const CHAT_OBJECTIVES = new Set(["OUTCOME_ENGAGEMENT", "MESSAGES"]);

/** Each campaign's channel: by its objective; campaigns without one by what they brought (more chats than leads = chats). */
export function channels(objects: readonly Obj[], days: readonly Day[]): Map<string, Channel> {
  const out = new Map<string, Channel>();
  for (const c of objects) {
    if (c.level !== "campaign") continue;
    const obj = String(c.objective ?? "").toUpperCase();
    if (LEAD_OBJECTIVES.has(obj)) out.set(c.id, "leads");
    else if (CHAT_OBJECTIVES.has(obj)) out.set(c.id, "chats");
  }
  const tally = new Map<string, { leads: number; msgs: number }>();
  for (const d of days) {
    if (!d.campaign_id || out.has(d.campaign_id)) continue;
    const v = tally.get(d.campaign_id) ?? { leads: 0, msgs: 0 };
    v.leads += Number(d.leads) || 0;
    v.msgs += Number(d.msgs) || 0;
    tally.set(d.campaign_id, v);
  }
  for (const [id, v] of tally) out.set(id, v.msgs > v.leads ? "chats" : "leads");
  return out;
}

/**
 * Only one channel's campaigns, each counting only its own results: a lead campaign's WhatsApp chats
 * aren't leads (Facebook reports both on the same ads, which made a lead cost half what it does).
 * `map` from channels() over all the objects, when the days are only part of them (history).
 */
export function onlyChannel<T extends { objects: Obj[]; days: Day[] }>(data: T, ch: Channel = "leads", map = channels(data.objects, data.days)): T {
  const of = (campaignId: string | null) => (campaignId ? (map.get(campaignId) ?? "leads") : "leads");
  const objects = data.objects.filter((o) => of(o.level === "campaign" ? o.id : o.campaign_id) === ch);
  const days = data.days
    .filter((d) => of(d.campaign_id) === ch)
    .map((d) => (ch === "leads" ? (d.msgs ? { ...d, msgs: 0 } : d) : d.leads ? { ...d, leads: 0 } : d));
  return { ...data, objects, days };
}

// ---- money ----
/** LKR for 1 unit of this currency. */
export const rateOf = (s: ScaleSettings, currency: string) => (currency === "LKR" ? 1 : s.fx);
export function rs(lkr: number | null | undefined) {
  if (lkr === null || lkr === undefined || !Number.isFinite(lkr)) return "–";
  return `Rs ${Math.round(lkr).toLocaleString("en-US")}`;
}

// ---- what each object is doing ----
export type Verdict = "winner" | "ok" | "losing" | "bad" | "learning" | "no_data" | "paused";
export function verdict(w: Windows, target: number, s: ScaleSettings, opts: { active: boolean; ageH: number | null }): Verdict {
  if (!opts.active) return "paused";
  if (opts.ageH !== null && opts.ageH < s.learn_h && w.d7.spend < 3 * target) return "learning";
  const recent = w.d3.spend > 0 ? w.d3 : w.d7;
  if (recent.spend < target * 0.5 && !recent.results) return "no_data";
  const c = recent.cost ?? Infinity;
  if (c <= (target * s.winner) / 100 && recent.results >= Math.min(2, s.min_results)) return "winner";
  if (c <= (target * s.loser) / 100) return "ok";
  if (c < (target * s.kill) / 100) return "losing";
  return "bad";
}

// ---------------------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------------------
export type Input = { now: Date; settings: ScaleSettings; accounts: Account[]; objects: Obj[]; days: Day[]; actions: PastAction[] };

const ACTIVE = (o: Obj | undefined) => o?.effective_status === "ACTIVE";
const hoursSince = (now: Date, iso: string | null | undefined) => (iso ? (now.getTime() - new Date(iso).getTime()) / 3_600_000 : null);
const fmtPct = (n: number) => `${Math.round(n)}%`;
const ctrPct = (ctr: number) => `${(ctr * 100).toFixed(1)}%`;

/** Ad sets with their own daily budget, and campaigns with a campaign budget: what budget rules change. */
export function budgetUnits(objects: readonly Obj[]) {
  const camps = new Map(objects.filter((o) => o.level === "campaign").map((o) => [o.id, o]));
  return objects.filter((o) => {
    if (!(Number(o.daily_budget) > 0)) return false;
    if (o.level === "campaign") return true;
    if (o.level !== "adset") return false;
    const c = o.campaign_id ? camps.get(o.campaign_id) : undefined;
    return !(c && Number(c.daily_budget) > 0);
  });
}

/** All the rules for one run. Sorted: most important first. */
export function evaluate(input: Input): Suggestion[] {
  const { now, settings: s, objects, days, actions } = input;
  const out: Suggestion[] = [];
  const acc = new Map(input.accounts.map((a) => [a.account_id, a]));
  const byId = new Map(objects.map((o) => [o.id, o]));
  const skip = new Set(s.skip);
  const skipped = (o: Obj) => skip.has(o.campaign_id ?? "") || (o.level === "campaign" && skip.has(o.id));
  // Active means the whole chain is on (an ad set in a paused campaign isn't).
  const live = (o: Obj) => ACTIVE(o) && (o.level === "campaign" || ACTIVE(byId.get(o.campaign_id ?? "")) || !byId.has(o.campaign_id ?? "")) && (o.level !== "ad" || ACTIVE(byId.get(o.adset_id ?? "")) || !byId.has(o.adset_id ?? ""));

  const todayOf = (accountId: string) => localDay(now, acc.get(accountId)?.timezone ?? "Asia/Colombo");
  const rate = (accountId: string) => rateOf(s, acc.get(accountId)?.currency ?? "LKR");
  /** Target in the account's currency. */
  const T = (accountId: string) => s.target / rate(accountId);
  const money = (accountId: string, v: number | null) => rs(v === null ? null : v * rate(accountId));

  const rowsOf = (o: Obj) => days.filter((d) => (o.level === "ad" ? d.ad_id === o.id : o.level === "adset" ? d.adset_id === o.id : d.campaign_id === o.id));
  const winOf = (o: Obj) => windows(rowsOf(o), todayOf(o.account_id));
  // What a budget buys now: only the ads (and ad sets) still running under it. An ad or ad set
  // paused yesterday no longer counts against the budget that feeds the rest.
  const liveRowsOf = (o: Obj) =>
    rowsOf(o).filter((d) => {
      const a = byId.get(d.ad_id);
      if (a && !live(a)) return false;
      const set = o.level === "campaign" && d.adset_id ? byId.get(d.adset_id) : undefined;
      return !(set && !live(set));
    });
  const nowOf = (o: Obj) => windows(liveRowsOf(o), todayOf(o.account_id));
  const lastChange = (id: string) =>
    actions
      .filter((a) => a.object_id === id && a.status === "done" && (a.kind === "budget_up" || a.kind === "budget_down" || a.kind === "budget_set"))
      .map((a) => a.done_at ?? a.created_at)
      .sort()
      .at(-1) ?? null;
  const adsIn = (adsetId: string) => objects.filter((o) => o.level === "ad" && o.adset_id === adsetId);
  const freqOf = (o: Obj) => {
    const ads = o.level === "ad" ? [o] : objects.filter((a) => a.level === "ad" && (o.level === "adset" ? a.adset_id === o.id : a.campaign_id === o.id) && live(a));
    const f = ads.map((a) => Number(a.frequency_7d) || 0);
    return f.length ? Math.max(...f) : 0;
  };

  // Today's total of the daily budgets Scale manages (LKR), for the daily cap.
  const units = budgetUnits(objects).filter((u) => live(u) && !skipped(u));
  let budgetTotal = units.reduce((t, u) => t + Number(u.daily_budget) * rate(u.account_id), 0);

  // ---------- budgets: ad sets / campaigns with their own daily budget ----------
  for (const u of units) {
    const t = T(u.account_id);
    const w = nowOf(u);
    const age = hoursSince(now, u.created_time);
    // New ones learn for learn_h hours: only budget_full (after their first day) touches them.
    const young = age !== null && age < s.learn_h;
    if (young && age < 24) continue;
    const changed = hoursSince(now, lastChange(u.id));
    const cooled = changed === null || changed >= s.cooldown_h;
    const b = Number(u.daily_budget);
    const c3 = w.d3.cost ?? Infinity;
    const label = u.level === "campaign" ? "campaign" : "ad set";

    // Winner: under target for 3 days and yesterday, enough results, today not going badly, audience not worn out.
    if (!young && s.rules.budget_up && cooled && w.d3.results >= s.min_results && c3 <= (t * s.winner) / 100 && w.y.results >= 1 && (w.y.cost ?? Infinity) <= t) {
      const todayBad = w.today.results === 0 && w.today.spend >= 1.5 * t;
      const tired = freqOf(u) >= 3.5;
      let next = Math.round(b * (1 + s.step / 100));
      if (s.max_budget !== null) next = Math.min(next, Math.floor(s.max_budget / rate(u.account_id)));
      if (s.daily_cap !== null) next = Math.min(next, Math.floor(b + (s.daily_cap - budgetTotal) / rate(u.account_id)));
      if (!todayBad && !tired && next > b) {
        budgetTotal += (next - b) * rate(u.account_id);
        out.push({
          kind: "budget_up", rule: "budget_up", level: u.level, object_id: u.id, account_id: u.account_id, object_name: u.name,
          reason: `${money(u.account_id, w.d3.cost)} a lead over the last 3 days (${w.d3.results} leads), ${money(u.account_id, w.y.cost)} yesterday. Under your ${rs(s.target)} target: +${fmtPct(((next - b) / b) * 100)} budget, ${money(u.account_id, b)} → ${money(u.account_id, next)} a day.`,
          before: { daily_budget: b }, after: { daily_budget: next },
          score: 50 + ((t - c3) / t) * w.d3.results * 10,
          auto: s.mode === "auto" && s.auto.budget_up,
        });
        continue;
      }
      // At the cap, the way to grow is a fresh ad set (the duplicate rule below).
    }

    // Running out of money while cheap: most of the budget spent at or under target (today counts here).
    const fullToday = w.today.spend >= 0.85 * b && w.today.results >= 2 && (w.today.cost ?? Infinity) <= t;
    const fullY = w.y.spend >= 0.9 * b && w.y.results >= 2 && (w.y.cost ?? Infinity) <= t;
    const cooledFull = changed === null || changed >= Math.min(s.cooldown_h, 24);
    const losing3 = w.d3.spend >= 2 * t && c3 >= (t * s.loser) / 100;
    const goingBadly = w.today.results === 0 && w.today.spend >= 1.5 * t;
    if (s.rules.budget_up && cooledFull && (fullToday || fullY) && !losing3 && !goingBadly && freqOf(u) < 3.5) {
      let next = Math.round(b * (1 + s.step / 100));
      if (s.max_budget !== null) next = Math.min(next, Math.floor(s.max_budget / rate(u.account_id)));
      if (s.daily_cap !== null) next = Math.min(next, Math.floor(b + (s.daily_cap - budgetTotal) / rate(u.account_id)));
      if (next > b) {
        budgetTotal += (next - b) * rate(u.account_id);
        const day = fullToday ? w.today : w.y;
        out.push({
          kind: "budget_up", rule: "budget_full", level: u.level, object_id: u.id, account_id: u.account_id, object_name: u.name,
          reason: `${fullToday ? "Today" : "Yesterday"} this ${label} spent ${money(u.account_id, day.spend)} of its ${money(u.account_id, b)} budget at ${money(u.account_id, day.cost)} a lead (${day.results} leads, target ${rs(s.target)}). It's running out of money while cheap: +${fmtPct(((next - b) / b) * 100)} budget, ${money(u.account_id, b)} → ${money(u.account_id, next)} a day.`,
          before: { daily_budget: b }, after: { daily_budget: next },
          score: 55 + ((t - (day.cost ?? t)) / t) * day.results * 5,
          auto: s.mode === "auto" && s.auto.budget_up,
        });
        continue;
      }
    }
    if (young) continue;

    // Losing for 7 days: pause (ad sets; a campaign budget is paused at its ad sets).
    if (u.level === "adset" && s.rules.pause_adset && pauseAdsetWhy(w, t, s)) {
      out.push(pauseAdset(u, w, t, s, money));
      continue;
    }

    // Over target for 3 days: lower the budget.
    if (s.rules.budget_down && cooled && w.d3.spend >= 2 * t && c3 >= (t * s.loser) / 100) {
      const floor = Math.ceil(s.min_budget / rate(u.account_id));
      const next = Math.max(floor, Math.round(b * (1 - s.step / 100)));
      if (next < b) {
        out.push({
          kind: "budget_down", rule: "budget_down", level: u.level, object_id: u.id, account_id: u.account_id, object_name: u.name,
          reason: `${w.d3.results ? `${money(u.account_id, w.d3.cost)} a lead` : "No leads"} over the last 3 days (${money(u.account_id, w.d3.spend)} spent). Over your ${rs(s.target)} target: -${fmtPct(((b - next) / b) * 100)} budget on this ${label}, ${money(u.account_id, b)} → ${money(u.account_id, next)} a day.`,
          before: { daily_budget: b }, after: { daily_budget: next },
          score: 40 + Math.min(40, (w.d3.spend / t) * 5),
          auto: s.mode === "auto" && s.auto.budget_down,
        });
      }
    }
  }

  // ---------- ad sets inside campaign budgets (CBO): pause the losing ones ----------
  if (s.rules.pause_adset) {
    const unitIds = new Set(units.map((u) => u.id));
    for (const a of objects.filter((o) => o.level === "adset" && live(o) && !skipped(o) && !unitIds.has(o.id))) {
      const age = hoursSince(now, a.created_time);
      if (age !== null && age < s.learn_h) continue;
      const t = T(a.account_id);
      const w = nowOf(a);
      const siblings = objects.filter((o) => o.level === "adset" && o.campaign_id === a.campaign_id && live(o));
      if (siblings.length > 1 && pauseAdsetWhy(w, t, s)) out.push(pauseAdset(a, w, t, s, money));
    }
  }

  // ---------- ads ----------
  const liveAds = objects.filter((o) => o.level === "ad" && live(o) && !skipped(o));
  const pausedIn = new Map<string, number>();
  const adWins = new Map(liveAds.map((a) => [a.id, winOf(a)]));
  for (const ad of [...liveAds].sort((x, y) => (adWins.get(y.id)!.d7.cost ?? Infinity) - (adWins.get(x.id)!.d7.cost ?? Infinity))) {
    const t = T(ad.account_id);
    const w = adWins.get(ad.id)!;
    const age = hoursSince(now, ad.created_time);
    const learning = age !== null && age < s.learn_h;
    const set = adsIn(ad.adset_id ?? "").filter((x) => live(x));
    const setW = ad.adset_id && byId.get(ad.adset_id) ? winOf(byId.get(ad.adset_id)!) : null;

    // Pause an ad that only spends (never the last one left in its ad set).
    if (s.rules.pause_ad && set.length - (pausedIn.get(ad.adset_id ?? "") ?? 0) > 1) {
      const noResult = w.life.spend >= 3 * t && w.life.results === 0;
      const muchWorse = !learning && w.d7.spend >= 3 * t && (w.d7.cost ?? Infinity) >= (t * s.kill) / 100 && setW?.d7.cost != null && (w.d7.cost ?? Infinity) >= 1.5 * setW.d7.cost;
      if (noResult || muchWorse) {
        pausedIn.set(ad.adset_id ?? "", (pausedIn.get(ad.adset_id ?? "") ?? 0) + 1);
        out.push({
          kind: "pause", rule: "pause_ad", level: "ad", object_id: ad.id, account_id: ad.account_id, object_name: ad.name,
          reason: noResult
            ? `Spent ${money(ad.account_id, w.life.spend)} with no lead (${rs(s.target)} target). The other ads in this ad set keep running.`
            : `${money(ad.account_id, w.d7.cost)} a lead over 7 days, against ${money(ad.account_id, setW!.d7.cost)} for its ad set and your ${rs(s.target)} target. The other ads keep running.`,
          before: { status: "ACTIVE" }, after: { status: "PAUSED" },
          score: 60 + Math.min(40, (w.d7.spend / t) * 5),
          auto: s.mode === "auto" && s.auto.pause,
        });
        continue;
      }
    }
    // Duplicate a winner into fresh ad sets (a new audience pool and learning, the same ad): a clear
    // winner over 7 days, or an ad off to a cheap start (2+ leads in 3 days at 60% of target, even while learning).
    const d3c = w.d3.cost ?? Infinity;
    const strong = !learning && w.d7.results >= 5 && (w.d7.cost ?? Infinity) <= t * 0.7 && d3c <= t;
    const early = w.d3.results >= 2 && d3c <= t * 0.6;
    if (s.rules.duplicate && (strong || early)) {
      const recent = actions.some((a) => a.kind === "duplicate" && a.object_id === ad.id && (hoursSince(now, a.done_at ?? a.created_at) ?? 999) < 24 * 7 && a.status !== "dismissed" && a.status !== "expired");
      const isCopy = /\(Scale copy\)\s*$/.test(byId.get(ad.adset_id ?? "")?.name ?? "");
      if (!recent && !isCopy) {
        // Half the target or less: two copies (two fresh audiences); otherwise one.
        const copies = early && d3c <= t * 0.5 ? 2 : 1;
        const two = copies === 2 ? "Two copies in fresh ad sets reach" : "A copy in a fresh ad set reaches";
        out.push({
          kind: "duplicate", rule: "duplicate", level: "ad", object_id: ad.id, account_id: ad.account_id, object_name: ad.name,
          reason: strong && copies === 1
            ? `A winner: ${w.d7.results} leads in 7 days at ${money(ad.account_id, w.d7.cost)} each (target ${rs(s.target)}). ${two} new people without disturbing this one.`
            : `Off to a cheap start: ${w.d3.results} leads in the last 3 days at ${money(ad.account_id, w.d3.cost)} each (target ${rs(s.target)}). ${two} new people while this one keeps running.`,
          before: { adset_id: ad.adset_id }, after: { adset_id: ad.adset_id, ad_id: ad.id, copies },
          score: 45 + Math.max(w.d7.results, w.d3.results * 2) + (copies - 1) * 5,
          auto: s.mode === "auto" && s.auto.duplicate,
        });
      }
    }
    if (learning) continue;

    // Tired: people have seen it a lot; clicks fall and each result costs more.
    if (s.rules.fatigue && w.d7.impressions >= 3000 && w.p7.ctr && w.d3.ctr !== null && w.d3.ctr < 0.75 * w.p7.ctr && (Number(ad.frequency_7d) || 0) >= 2.5) {
      const worse = (w.d3.cost ?? Infinity) > (w.p7.cost ?? Infinity) * 1.3 || (w.d3.results === 0 && w.d3.spend >= t);
      if (worse) {
        out.push({
          kind: "fatigue", rule: "fatigue", level: "ad", object_id: ad.id, account_id: ad.account_id, object_name: ad.name,
          reason: `People have seen this ad ${(Number(ad.frequency_7d) || 0).toFixed(1)} times this week. Clicks fell from ${ctrPct(w.p7.ctr ?? 0)} to ${ctrPct(w.d3.ctr ?? 0)}${w.d3.cost ? ` and a lead now costs ${money(ad.account_id, w.d3.cost)}` : ""}. Make a new version: a new photo or video, or a new first line, same offer.`,
          before: {}, after: {},
          score: 30,
          auto: false,
        });
      }
    }
  }

  // ---------- optional: stop-loss for today ----------
  if (s.stop_loss) {
    for (const u of units) {
      const tz = acc.get(u.account_id)?.timezone ?? "Asia/Colombo";
      if (localHour(now, tz) < 11) continue;
      const t = T(u.account_id);
      const w = nowOf(u);
      const b = Number(u.daily_budget);
      if (w.today.results === 0 && w.today.spend >= Math.max(2 * t, 0.4 * b) && (w.y.results === 0 || (w.y.cost ?? 0) > t)) {
        if (out.some((x) => x.object_id === u.id && x.kind === "pause")) continue;
        out.push({
          kind: "pause", rule: "stop_loss", level: u.level, object_id: u.id, account_id: u.account_id, object_name: u.name,
          reason: `Stop-loss: ${money(u.account_id, w.today.spend)} spent today with no lead, and yesterday was over target. Paused until tomorrow morning.`,
          before: { status: "ACTIVE" }, after: { status: "PAUSED", resume_at: nextLocal(now, tz, 0).toISOString() },
          score: 90,
          auto: true,
        });
      }
    }
  }

  // ---------- optional: quiet hours ----------
  if (s.quiet.on) {
    for (const u of units) {
      const tz = acc.get(u.account_id)?.timezone ?? "Asia/Colombo";
      if (!inQuiet(localHour(now, tz), s.quiet)) continue;
      if (out.some((x) => x.object_id === u.id && x.kind === "pause")) continue;
      out.push({
        kind: "pause", rule: "quiet", level: u.level, object_id: u.id, account_id: u.account_id, object_name: u.name,
        reason: `Quiet hours ${hh(s.quiet.from)}–${hh(s.quiet.to)}: paused, back on at ${hh(s.quiet.to)}.`,
        before: { status: "ACTIVE" }, after: { status: "PAUSED", resume_at: nextLocal(now, tz, s.quiet.to).toISOString() },
        score: 20,
        auto: true,
      });
    }
  }

  // A campaign budget with a losing ad set: pausing that ad set fixes the cost; cutting the
  // campaign's budget as well would starve the ad sets that work.
  const fixing = new Set(out.filter((x) => x.kind === "pause" && x.level === "adset").map((x) => byId.get(x.object_id)?.campaign_id ?? ""));
  // One suggestion per object and kind; the highest score first.
  const seen = new Set<string>();
  return out
    .filter((x) => !(x.kind === "budget_down" && x.level === "campaign" && fixing.has(x.object_id)))
    .sort((a, b) => b.score - a.score)
    .filter((x) => {
      const k = `${x.object_id}:${x.kind}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((x) => ({ ...x, score: round2(x.score) }));
}

function pauseAdsetWhy(w: Windows, t: number, s: ScaleSettings) {
  return w.d7.spend >= 4 * t && (w.d7.results === 0 || (w.d7.cost ?? Infinity) >= (t * s.kill) / 100) && (w.d3.cost ?? Infinity) >= (t * s.loser) / 100;
}
function pauseAdset(a: Obj, w: Windows, t: number, s: ScaleSettings, money: (acc: string, v: number | null) => string): Suggestion {
  return {
    kind: "pause", rule: "pause_adset", level: "adset", object_id: a.id, account_id: a.account_id, object_name: a.name,
    reason: w.d7.results
      ? `${money(a.account_id, w.d7.cost)} a lead over 7 days (${w.d7.results} leads for ${money(a.account_id, w.d7.spend)}), and still over target in the last 3 days. Your target is ${rs(s.target)}.`
      : `Spent ${money(a.account_id, w.d7.spend)} in 7 days with no lead.`,
    before: { status: "ACTIVE" }, after: { status: "PAUSED" },
    score: 70 + Math.min(30, (w.d7.spend / t) * 2),
    auto: s.mode === "auto" && s.auto.pause,
  };
}

export const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
export const inQuiet = (hour: number, q: { from: number; to: number }) => (q.from < q.to ? hour >= q.from && hour < q.to : hour >= q.from || hour < q.to);

/**
 * Pauses that end by themselves (stop-loss, quiet hours): due when resume_at has passed, nothing
 * resumed the object since, and it is still paused (the seller didn't change it).
 */
export function dueResumes(now: Date, actions: readonly (PastAction & { id?: string; level?: Level; account_id?: string; object_name?: string | null })[], objects: readonly Obj[]): Suggestion[] {
  const byId = new Map(objects.map((o) => [o.id, o]));
  const out: Suggestion[] = [];
  const done = actions.filter((a) => a.status === "done");
  for (const a of done) {
    if (a.kind !== "pause" || (a.rule !== "stop_loss" && a.rule !== "quiet")) continue;
    const at = typeof a.after.resume_at === "string" ? a.after.resume_at : null;
    if (!at || new Date(at).getTime() > now.getTime()) continue;
    const t = a.done_at ?? a.created_at;
    const later = done.some((b) => b.object_id === a.object_id && (b.kind === "resume" || b.kind === "pause") && (b.done_at ?? b.created_at) > t);
    if (later) continue;
    const o = byId.get(a.object_id);
    if (!o || o.status !== "PAUSED") continue;
    out.push({
      kind: "resume", rule: a.rule as Rule, level: o.level, object_id: o.id, account_id: o.account_id, object_name: o.name,
      reason: a.rule === "quiet" ? "Quiet hours are over: back on." : "A new day: back on after yesterday's stop-loss.",
      before: { status: "PAUSED" }, after: { status: "ACTIVE" },
      score: 95,
      auto: true,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------------------
// Best times and audiences
// ---------------------------------------------------------------------------------------
export type HourRow = { account_id: string; day: string; hour: number; spend: number; impressions: number; link_clicks: number; results: number };
export type Cell = { spend: number; results: number; cost: number | null };
export type Times = {
  grid: Cell[][]; // [weekday 0 = Monday][hour]
  hours: Cell[];
  days: Cell[];
  total: Cell;
  best: { from: number; to: number; cost: number | null; share: number } | null;
  quiet: { from: number; to: number; spendShare: number; resultShare: number; weekly: number } | null;
  bestDay: number | null;
  worstDay: number | null;
  daysCovered: number;
};

const cell = (spend: number, results: number): Cell => ({ spend: round2(spend), results, cost: results ? round2(spend / results) : null });

/** Hour-by-hour and day-by-day results (LKR), the cheapest stretch of hours, and hours worth pausing. */
export function bestTimes(rows: readonly HourRow[], s: ScaleSettings, currencyOf: (accountId: string) => string): Times {
  const g = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ spend: 0, results: 0 })));
  const dayset = new Set<string>();
  for (const r of rows) {
    const lkr = (Number(r.spend) || 0) * rateOf(s, currencyOf(r.account_id));
    const c = g[weekday(r.day)]![r.hour]!;
    c.spend += lkr;
    c.results += Number(r.results) || 0;
    dayset.add(r.day);
  }
  const grid = g.map((row) => row.map((c) => cell(c.spend, c.results)));
  const hours = Array.from({ length: 24 }, (_, h) => cell(g.reduce((t, row) => t + row[h]!.spend, 0), g.reduce((t, row) => t + row[h]!.results, 0)));
  const days = g.map((row) => cell(row.reduce((t, c) => t + c.spend, 0), row.reduce((t, c) => t + c.results, 0)));
  const total = cell(hours.reduce((t, c) => t + c.spend, 0), hours.reduce((t, c) => t + c.results, 0));
  const weeks = Math.max(1, dayset.size / 7);

  // The cheapest 6-hour stretch with real results.
  let best: Times["best"] = null;
  if (total.results >= 10) {
    for (let from = 0; from < 24; from++) {
      let sp = 0, re = 0;
      for (let k = 0; k < 6; k++) {
        sp += hours[(from + k) % 24]!.spend;
        re += hours[(from + k) % 24]!.results;
      }
      if (re >= 3 && (!best || sp / re < (best.cost ?? Infinity))) best = { from, to: (from + 6) % 24, cost: round2(sp / re), share: re / total.results };
    }
  }

  // Hours to pause: the longest run of 3+ hours each costing 1.5x the target (or spending with nothing).
  let quiet: Times["quiet"] = null;
  if (total.results >= 10) {
    const bad = hours.map((c) => c.spend >= s.target * 0.3 * weeks && (c.cost === null || c.cost >= 1.5 * s.target));
    let bestRun: [number, number] | null = null;
    for (let from = 0; from < 24; from++) {
      if (!bad[from] || bad[(from + 23) % 24]) continue;
      let len = 0;
      while (len < 23 && bad[(from + len) % 24]) len++;
      if (len >= 3 && (!bestRun || len > bestRun[1])) bestRun = [from, len];
    }
    if (bestRun) {
      const [from, len] = bestRun;
      let sp = 0, re = 0;
      for (let k = 0; k < len; k++) {
        sp += hours[(from + k) % 24]!.spend;
        re += hours[(from + k) % 24]!.results;
      }
      if (sp / Math.max(1, total.spend) >= 0.05) quiet = { from, to: (from + len) % 24, spendShare: sp / total.spend, resultShare: re / total.results, weekly: Math.round(sp / weeks) };
    }
  }

  const ranked = days.map((c, i) => ({ i, c })).filter((x) => x.c.results >= 3);
  ranked.sort((a, b) => (a.c.cost ?? Infinity) - (b.c.cost ?? Infinity));
  return { grid, hours, days, total, best, quiet, bestDay: ranked[0]?.i ?? null, worstDay: ranked.length > 1 ? ranked.at(-1)!.i : null, daysCovered: dayset.size };
}

export type SegmentRow = { account_id: string; kind: "age_gender" | "region" | "placement"; key: string; spend: number; impressions: number; link_clicks: number; results: number };
export type Segment = { key: string; label: string; spend: number; results: number; cost: number | null; share: number; verdict: "best" | "good" | "costly" | "waste" | "small" };

const PLACEMENT: Record<string, string> = {
  feed: "Feed", facebook_reels: "Reels", instagram_reels: "Reels", story: "Stories", instagram_stories: "Stories", facebook_stories: "Stories",
  marketplace: "Marketplace", video_feeds: "Video feeds", right_hand_column: "Right column", search: "Search", instream_video: "In-stream video",
  an_classic: "Audience Network", rewarded_video: "Rewarded video", instagram_explore: "Explore", instagram_explore_grid_home: "Explore home",
  messenger_inbox: "Messenger inbox", facebook_profile_feed: "Profile feed", instagram_profile_feed: "Profile feed", threads_feed: "Threads",
};
export function segmentLabel(kind: SegmentRow["kind"], key: string) {
  if (kind === "age_gender") {
    const [age, gender] = key.split("|");
    return `${gender === "female" ? "Women" : gender === "male" ? "Men" : "Unknown"} ${age ?? ""}`.trim();
  }
  if (kind === "placement") {
    const [platform, pos] = key.split("|");
    const p = platform === "facebook" ? "Facebook" : platform === "instagram" ? "Instagram" : platform === "audience_network" ? "Audience Network" : platform === "messenger" ? "Messenger" : platform === "threads" ? "Threads" : (platform ?? "");
    const where = PLACEMENT[pos ?? ""] ?? (pos ?? "").replace(/_/g, " ");
    return (where.startsWith(p) ? where : `${p} ${where}`).trim();
  }
  return key;
}

/** One breakdown (all accounts together, LKR), with the best and the wasteful parts marked. */
export function segments(rows: readonly SegmentRow[], kind: SegmentRow["kind"], s: ScaleSettings, currencyOf: (accountId: string) => string): Segment[] {
  const m = new Map<string, { spend: number; results: number }>();
  for (const r of rows.filter((x) => x.kind === kind)) {
    const v = m.get(r.key) ?? { spend: 0, results: 0 };
    v.spend += (Number(r.spend) || 0) * rateOf(s, currencyOf(r.account_id));
    v.results += Number(r.results) || 0;
    m.set(r.key, v);
  }
  const totalSpend = [...m.values()].reduce((t, v) => t + v.spend, 0) || 1;
  return [...m.entries()]
    .map(([key, v]) => {
      const cost = v.results ? round2(v.spend / v.results) : null;
      const small = v.spend < s.target * 2 && v.results < 3;
      const verdict: Segment["verdict"] = small ? "small" : cost === null ? "waste" : cost <= (s.target * s.winner) / 100 ? "best" : cost <= s.target ? "good" : cost >= 2 * s.target ? "waste" : "costly";
      return { key, label: segmentLabel(kind, key), spend: round2(v.spend), results: v.results, cost, share: v.spend / totalSpend, verdict };
    })
    .sort((a, b) => b.spend - a.spend);
}
