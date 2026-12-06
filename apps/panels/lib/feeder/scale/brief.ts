import "server-only";

import { gateway, gatewayReady } from "../autopublish/gateway";
import { feederDb } from "../db";
import type { ScaleData } from "./data";
import { localDay, rateOf, rs, windows, type ScaleSettings, type Suggestion } from "./rules";

/**
 * The morning brief: yesterday against the week before, the best and the worst ads, and what to do.
 * Written by OpenAI through the n8n gateway (its "OpenAI API key" credential) from these numbers only;
 * when the AI isn't reachable, a plain brief from the same numbers.
 */

export type BriefNumbers = {
  target: number;
  yesterday: { spend: number; results: number; cost: number | null };
  last7: { spend: number; results: number; cost: number | null };
  prev7: { spend: number; results: number; cost: number | null };
  winners: { name: string; results: number; cost: number | null }[];
  losers: { name: string; spend: number; results: number; cost: number | null }[];
  todo: string[];
  orders7: number;
};

export function briefNumbers(data: ScaleData, s: ScaleSettings, suggestions: Suggestion[], orders: Map<string, { orders: number }>, now = new Date()): BriefNumbers {
  const cur = new Map(data.accounts.map((a) => [a.account_id, a]));
  const lkr = (accountId: string) => rateOf(s, cur.get(accountId)?.currency ?? "LKR");
  // Each account's days are its own; money in LKR.
  const tot = { y: { spend: 0, results: 0 }, d7: { spend: 0, results: 0 }, p7: { spend: 0, results: 0 } };
  for (const a of data.accounts) {
    const w = windows(data.days.filter((d) => d.account_id === a.account_id), localDay(now, a.timezone));
    for (const k of ["y", "d7", "p7"] as const) {
      tot[k].spend += w[k].spend * lkr(a.account_id);
      tot[k].results += w[k].results;
    }
  }
  const c = (x: { spend: number; results: number }) => ({ spend: Math.round(x.spend), results: x.results, cost: x.results ? Math.round(x.spend / x.results) : null });
  const ads = data.objects
    .filter((o) => o.level === "ad")
    .map((o) => {
      const w = windows(data.days.filter((d) => d.ad_id === o.id), localDay(now, cur.get(o.account_id)?.timezone ?? "Asia/Colombo"));
      return { name: (o.name ?? "Ad").slice(0, 80), spend: Math.round(w.d7.spend * lkr(o.account_id)), results: w.d7.results, cost: w.d7.results ? Math.round((w.d7.spend * lkr(o.account_id)) / w.d7.results) : null };
    })
    .filter((x) => x.spend > 0);
  const winners = ads.filter((x) => x.results >= 3 && x.cost !== null && x.cost <= s.target).sort((a, b) => (a.cost ?? 0) - (b.cost ?? 0)).slice(0, 3);
  const losers = ads.filter((x) => x.spend >= 2 * s.target && (x.cost === null || x.cost > 1.5 * s.target)).sort((a, b) => b.spend - a.spend).slice(0, 3);
  let orders7 = 0;
  for (const v of orders.values()) orders7 += v.orders;
  return {
    target: s.target,
    yesterday: c(tot.y),
    last7: c(tot.d7),
    prev7: c(tot.p7),
    winners: winners.map(({ name, results, cost }) => ({ name, results, cost })),
    losers,
    todo: suggestions.filter((x) => x.kind !== "resume").slice(0, 5).map((x) => `${x.object_name ?? "An ad"}: ${x.reason}`.slice(0, 300)),
    orders7,
  };
}

/** The brief without AI (also what the AI is checked against). */
export function plainBrief(n: BriefNumbers): { summary: string; tips: string[] } {
  const y = n.yesterday;
  const trend = n.last7.cost !== null && n.prev7.cost !== null ? (n.last7.cost < n.prev7.cost ? "cheaper than" : n.last7.cost > n.prev7.cost ? "dearer than" : "the same as") : null;
  const summary = [
    y.results ? `Yesterday: ${y.results} results for ${rs(y.spend)}, ${rs(y.cost)} each (target ${rs(n.target)}).` : y.spend ? `Yesterday: ${rs(y.spend)} spent with no results.` : "No spend yesterday.",
    n.last7.results ? `Last 7 days: ${rs(n.last7.cost)} a result${trend ? `, ${trend} the week before (${rs(n.prev7.cost)})` : ""}.` : "",
    n.orders7 ? `${n.orders7} WhatsApp orders from your ads this week.` : "",
  ].filter(Boolean).join(" ");
  const tips = [
    ...n.todo.slice(0, 3),
    ...(n.winners[0] ? [`Your best ad: ${n.winners[0].name} (${rs(n.winners[0].cost)} a result). Make more ads like it.`] : []),
    ...(n.losers[0] ? [`${n.losers[0].name} spent ${rs(n.losers[0].spend)} this week at ${n.losers[0].cost ? rs(n.losers[0].cost) + " a result" : "no results"}.`] : []),
  ].slice(0, 5);
  return { summary, tips };
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "tips"],
  properties: { summary: { type: "string" }, tips: { type: "array", items: { type: "string" } } },
} as const;

const SYSTEM = `You are an ads coach for a small Sri Lankan business that sells with Facebook and Instagram lead and WhatsApp ads.
Write this morning's brief from the numbers given. Simple English, short sentences, friendly, no jargon.
- summary: 2-3 sentences: how yesterday and the last 7 days went against the target cost per result.
- tips: 3-5 tips, each ONE concrete action for today, at most 25 words, most important first. Use the "todo" list first.
Use only the numbers given; never invent numbers, names or results. Money as "Rs 1,234". No health claims about products.`;

/** Writes (or rewrites) today's brief. Returns it. */
export async function makeBrief(userId: string, n: BriefNumbers, day: string) {
  let out = plainBrief(n);
  if (gatewayReady() && (n.last7.spend > 0 || n.yesterday.spend > 0)) {
    const r = await gateway({
      action: "ai",
      model: "gpt-5.4-mini",
      name: "scale_brief",
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: JSON.stringify(n) },
      ],
      schema: SCHEMA as unknown as Record<string, unknown>,
      max_tokens: 900,
    }, 60_000).catch(() => null);
    try {
      const text = r?.ok ? String(r.body?.choices?.[0]?.message?.content ?? "") : "";
      const j = text ? (JSON.parse(text) as { summary?: unknown; tips?: unknown }) : null;
      const tips = Array.isArray(j?.tips) ? j!.tips.map((t) => String(t).trim()).filter(Boolean).slice(0, 5) : [];
      if (j && typeof j.summary === "string" && j.summary.trim() && tips.length) out = { summary: j.summary.trim().slice(0, 1200), tips: tips.map((t) => t.slice(0, 300)) };
    } catch {
      // keep the plain brief
    }
  }
  await feederDb().from("scale_briefs").upsert({ user_id: userId, day, summary: out.summary, tips: out.tips, numbers: n, created_at: new Date().toISOString() }, { onConflict: "user_id,day" });
  return out;
}
