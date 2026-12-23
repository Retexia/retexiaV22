import "server-only";

import { gateway, type GatewayReply } from "../autopublish/gateway";
import { feederDb } from "../db";
import { asSeller } from "../meta-connection";
import type { ActionRow } from "./data";
import { fbError, fromMinor, toMinor } from "./parse";
import { rateOf, readSettings, rs, type Kind, type Level } from "./rules";

/**
 * Makes one Scale change on Facebook (a suggestion the seller pressed Apply on, an Auto-mode change,
 * a button on the Ads tab, or an Undo). Every change is a row in feeder.scale_actions first
 * (status running), so it is never made twice; then done / failed with what Facebook answered.
 *
 *   budget_up / budget_down / budget_set   POST {id} daily_budget   (checked first: unchanged since?)
 *   pause / resume                          POST {id} status
 *   duplicate                               POST {ad set}/copies (no ads, paused) → POST {ad}/copies into it → switch it on
 */

export type ApplyResult = { ok: boolean; message: string };

const say = (r: GatewayReply) => (r.network ? "Retexia couldn't reach Facebook. Try again in a minute." : `Facebook said: ${fbError(r.body, r.status).message}`);

async function post(path: string, params: Record<string, unknown>) {
  return gateway({ action: "meta", method: "POST", path, params }, 90_000);
}

/** Claims the row (suggested → running) so two clicks / the clock never apply it twice. */
async function claim(userId: string, id: string): Promise<ActionRow | null> {
  const { data } = await feederDb()
    .from("scale_actions")
    .update({ status: "running", decided_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("id", id)
    .eq("status", "suggested")
    .select("*")
    .maybeSingle();
  return (data as ActionRow | null) ?? null;
}

async function finish(userId: string, id: string, ok: boolean, patch: { result?: Record<string, unknown>; error?: string | null; after?: Record<string, unknown> }) {
  await feederDb()
    .from("scale_actions")
    .update({ status: ok ? "done" : "failed", done_at: new Date().toISOString(), result: patch.result ?? {}, error: ok ? null : (patch.error ?? "Failed").slice(0, 500), ...(patch.after ? { after: patch.after } : {}) })
    .eq("user_id", userId)
    .eq("id", id);
}

async function currencyOf(userId: string, accountId: string) {
  const { data } = await feederDb().from("scale_accounts").select("currency").eq("user_id", userId).eq("account_id", accountId).maybeSingle();
  return (data?.currency as string | undefined) ?? "LKR";
}

/** Applies one suggested action. Always as the seller (their token or Retexia's gateway). */
export async function applyAction(userId: string, actionId: string, source: "rule" | "auto" | "seller" | "undo" = "seller"): Promise<ApplyResult> {
  return asSeller(userId, async () => {
    const a = await claim(userId, actionId);
    if (!a) return { ok: false, message: "Already done, or no longer suggested. Reload the page." };
    if (source === "auto") await feederDb().from("scale_actions").update({ source: "auto" }).eq("id", a.id);
    const db = feederDb();
    const currency = await currencyOf(userId, a.account_id);
    const money = async (v: number) => {
      const { data } = await db.from("scale_settings").select("settings").eq("user_id", userId).maybeSingle();
      return rs(v * rateOf(readSettings(data?.settings), currency));
    };

    try {
      if (a.kind === "fatigue") {
        await finish(userId, a.id, true, { result: { noted: true } });
        return { ok: true, message: "Noted. Make a new version of this ad in Autopublish." };
      }

      if (a.kind === "budget_up" || a.kind === "budget_down" || a.kind === "budget_set") {
        const want = Number(a.after.daily_budget);
        if (!(want > 0)) throw new Error("No budget to set.");
        // Changed in Ads Manager since the suggestion? Then don't overwrite the seller's choice.
        const now = await gateway({ action: "meta", method: "GET", path: a.object_id, params: { fields: "daily_budget,effective_status" } });
        if (!now.ok) throw new Error(say(now));
        const live = fromMinor((now.body as { daily_budget?: string } | null)?.daily_budget, currency);
        const was = Number(a.before.daily_budget);
        if (live === null) throw new Error("This doesn't have a daily budget on Facebook any more (a lifetime or campaign budget).");
        if (a.source !== "seller" && a.source !== "undo" && was > 0 && Math.abs(live - was) > Math.max(1, was * 0.01)) {
          throw new Error(`The budget was changed in Ads Manager since (now ${await money(live)} a day). Scale looks again at the next check.`);
        }
        const r = await post(a.object_id, { daily_budget: toMinor(want, currency) });
        if (!r.ok) throw new Error(say(r));
        await db.from("scale_objects").update({ daily_budget: want }).eq("user_id", userId).eq("id", a.object_id);
        await finish(userId, a.id, true, { result: { daily_budget: want, before_live: live }, after: { ...a.after, daily_budget: want } });
        return { ok: true, message: `Budget set to ${await money(want)} a day.` };
      }

      if (a.kind === "pause" || a.kind === "resume") {
        const status = a.kind === "pause" ? "PAUSED" : "ACTIVE";
        const r = await post(a.object_id, { status });
        if (!r.ok) throw new Error(say(r));
        await db.from("scale_objects").update({ status, effective_status: status }).eq("user_id", userId).eq("id", a.object_id);
        await finish(userId, a.id, true, { result: { status } });
        return { ok: true, message: a.kind === "pause" ? "Paused." : "Switched back on." };
      }

      if (a.kind === "duplicate") {
        const adsetId = String(a.before.adset_id ?? "");
        if (!/^\d{5,25}$/.test(adsetId)) throw new Error("The ad set of this ad is unknown. Sync again.");
        const want = Math.min(3, Math.max(1, Math.round(Number(a.after.copies) || 1)));
        const sets: string[] = [];
        const ads: string[] = [];
        let allOn = true;
        let problem: string | null = null;
        for (let i = 0; i < want; i++) {
          // 1. A copy of the ad set without its ads, paused.
          const c1 = await post(`${adsetId}/copies`, { deep_copy: false, status_option: "PAUSED", rename_options: { rename_strategy: "ONLY_TOP_LEVEL_RENAME", rename_suffix: " (Scale copy)" } });
          const newSet = String((c1.body as { copied_adset_id?: string } | null)?.copied_adset_id ?? "");
          if (!c1.ok || !newSet) {
            problem = c1.ok ? "Facebook didn't return the new ad set." : say(c1);
            break;
          }
          // 2. The winning ad into it.
          const c2 = await post(`${a.object_id}/copies`, { adset_id: newSet, status_option: "ACTIVE", rename_options: { rename_strategy: "NO_RENAME" } });
          const newAd = String((c2.body as { copied_ad_id?: string } | null)?.copied_ad_id ?? "");
          if (!c2.ok || !newAd) {
            problem = `A new ad set was made (paused) but the ad couldn't be copied: ${c2.ok ? "no ad id" : say(c2)}`;
            break;
          }
          // 3. Switch the new ad set on.
          const on = await post(newSet, { status: "ACTIVE" });
          if (!on.ok) allOn = false;
          sets.push(newSet);
          ads.push(newAd);
        }
        if (!sets.length) {
          await finish(userId, a.id, false, { error: problem ?? "The ad couldn't be copied." });
          return { ok: false, message: problem ?? "The ad couldn't be copied." };
        }
        // adset_id / ad_id: the first copy (what Undo and older rows read); adset_ids: every copy.
        await finish(userId, a.id, true, { result: { adset_id: sets[0], ad_id: ads[0], adset_ids: sets, ad_ids: ads, active: allOn, ...(problem ? { problem } : {}) }, after: { ...a.after, new_adset_id: sets[0], new_ad_id: ads[0] } });
        const n = sets.length === 1 ? "a new ad set" : `${sets.length} new ad sets`;
        if (problem) return { ok: true, message: `Copied into ${n} (of ${want}). ${problem}` };
        return { ok: true, message: allOn ? `Copied into ${n} and switched on.` : `Copied into ${n}; switch them on in Ads Manager.` };
      }
      throw new Error("Unknown change.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed";
      await finish(userId, a.id, false, { error: msg });
      return { ok: false, message: msg };
    }
  });
}

/** A new action row ready to apply (status suggested). Any open suggestion of the same kind on the object makes way. */
export async function newAction(
  userId: string,
  row: { account_id: string; object_id: string; level: Level; object_name: string | null; kind: Kind; rule: string; reason: string; before: Record<string, unknown>; after: Record<string, unknown>; source: "seller" | "undo"; undo_of?: string | null },
): Promise<string> {
  const db = feederDb();
  await db.from("scale_actions").update({ status: "expired" }).eq("user_id", userId).eq("object_id", row.object_id).eq("kind", row.kind).eq("status", "suggested");
  const { data, error } = await db.from("scale_actions").insert({ user_id: userId, ...row, status: "suggested" }).select("id").single();
  if (error || !data) throw new Error(error?.code === "23505" ? "Another change on this is running. Try again in a minute." : "Couldn't save the change.");
  return String(data.id);
}

/** Undo a change: the opposite change, logged as its own row; the original is marked undone. */
export async function undoAction(userId: string, actionId: string): Promise<ApplyResult> {
  const db = feederDb();
  const { data } = await db.from("scale_actions").select("*").eq("user_id", userId).eq("id", actionId).maybeSingle();
  const a = data as ActionRow | null;
  if (!a || a.status !== "done") return { ok: false, message: "Only a finished change can be undone." };
  let id: string;
  if (a.kind === "budget_up" || a.kind === "budget_down" || a.kind === "budget_set") {
    const back = Number(a.before.daily_budget);
    if (!(back > 0)) return { ok: false, message: "The old budget isn't known." };
    id = await newAction(userId, { account_id: a.account_id, object_id: a.object_id, level: a.level, object_name: a.object_name, kind: "budget_set", rule: "seller", reason: "Undo: back to the old budget.", before: { daily_budget: a.after.daily_budget }, after: { daily_budget: back }, source: "undo", undo_of: a.id });
  } else if (a.kind === "pause" || a.kind === "resume") {
    const kind = a.kind === "pause" ? "resume" : "pause";
    id = await newAction(userId, { account_id: a.account_id, object_id: a.object_id, level: a.level, object_name: a.object_name, kind, rule: "seller", reason: `Undo: ${kind === "resume" ? "switched back on" : "paused again"}.`, before: { status: a.kind === "pause" ? "PAUSED" : "ACTIVE" }, after: { status: kind === "resume" ? "ACTIVE" : "PAUSED" }, source: "undo", undo_of: a.id });
  } else if (a.kind === "duplicate") {
    const list = Array.isArray(a.result.adset_ids) ? (a.result.adset_ids as unknown[]).map(String) : [String(a.result.adset_id ?? a.after.new_adset_id ?? "")];
    const sets = list.filter((x) => /^\d{5,25}$/.test(x));
    if (!sets.length) return { ok: false, message: "The copy isn't known." };
    // Every copy is paused (each its own logged change).
    let failed: ApplyResult | null = null;
    for (const set of sets) {
      const one = await newAction(userId, { account_id: a.account_id, object_id: set, level: "adset", object_name: `${a.object_name ?? "Ad"} (Scale copy)`, kind: "pause", rule: "seller", reason: "Undo: the copied ad set is paused.", before: { status: "ACTIVE" }, after: { status: "PAUSED" }, source: "undo", undo_of: a.id });
      const r = await applyAction(userId, one, "undo");
      if (!r.ok) failed = r;
    }
    if (failed) return failed;
    await db.from("scale_actions").update({ status: "undone" }).eq("user_id", userId).eq("id", a.id);
    return { ok: true, message: sets.length > 1 ? `Undone. The ${sets.length} copied ad sets are paused.` : "Undone. Paused." };
  } else return { ok: false, message: "This can't be undone." };
  const r = await applyAction(userId, id, "undo");
  if (r.ok) await db.from("scale_actions").update({ status: "undone" }).eq("user_id", userId).eq("id", a.id);
  return r.ok ? { ok: true, message: `Undone. ${r.message}` } : r;
}
