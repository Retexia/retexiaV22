import "server-only";

import type { Ask } from "./brain/prompts";
import { lamiDb } from "./db";

export type Thought = { ok: true; text: string } | { ok: false; problem: "limit_answers" | "full_today" | "no_credits" | "no_thinking" };
const LKR = 0.005 * 333; // one kie credit in rupees

/**
 * One question to the AI. It goes through n8n ("Lami 3 - Think"), which keeps the kie key; this app never sees it.
 * Every answer's real cost is written down. Failed ones are free for the shop.
 */
export async function think(shopId: string, what: "reply" | "comment" | "plan" | "talk", ask: Ask): Promise<Thought> {
  const db = lamiDb();
  const [{ data: left }, { data: free }] = await Promise.all([db.rpc("lami_answers_left", { p_shop: shopId }), db.rpc("lami_free_left", { p_shop: shopId })]);
  if (typeof left === "number" && left <= 0) return { ok: false, problem: "limit_answers" };
  if (free !== null && Number(free) < 1) return { ok: false, problem: "full_today" };
  const { data } = await db.from("lami_settings").select("value").eq("key", "webhooks").maybeSingle();
  const url = (data?.value as Record<string, string> | undefined)?.think;
  const began = Date.now();
  let out: { ok?: boolean; text?: string; credits?: number; problem?: string } = {};
  try {
    if (!url) throw new Error("no thinking address in lami_settings");
    const res = await fetch(url, {
      method: "POST", headers: { "content-type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(what === "plan" ? 110_000 : 50_000),
      body: JSON.stringify({ effort: ask.effort, messages: [{ role: "system", content: ask.system }, { role: "user", content: ask.user }] }),
    });
    if (!res.ok) throw new Error(`n8n answered ${res.status}`);
    out = (await res.json()) as typeof out;
  } catch (error) {
    out = { ok: false, problem: error instanceof Error ? error.message : "no answer" };
  }
  const ok = out.ok === true && Boolean(out.text), credits = Number(out.credits) || 0;
  const problem = ok ? null : String(out.problem ?? "empty answer").slice(0, 300);
  await db.from("lami_thoughts").insert({ shop_id: shopId, what, ok, problem, credits, cost_lkr: Math.round(credits * LKR * 100) / 100, ms: Date.now() - began });
  if (ok) return { ok: true, text: out.text! };
  console.error("[lami think]", what, problem);
  return { ok: false, problem: /\b402\b|credit|insufficient|balance/i.test(problem ?? "") ? "no_credits" : "no_thinking" };
}
