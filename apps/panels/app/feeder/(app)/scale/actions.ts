"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AccessError, dbMessage, run, type ActionResult } from "@/lib/action";
import { feederDb } from "@/lib/feeder/db";
import { applyAction, newAction, undoAction } from "@/lib/feeder/scale/apply";
import { availableAccounts, getScaleState, scaleUser } from "@/lib/feeder/scale/data";
import { rateOf, readSettings, rs } from "@/lib/feeder/scale/rules";
import { resumeHeld, runSeller } from "@/lib/feeder/scale/runner";

async function user() {
  const u = await scaleUser();
  if (!u) throw new AccessError("Please sign in again.");
  return u;
}
const done = (r: { ok: boolean; message: string }): ActionResult => {
  revalidatePath("/scale", "layout");
  return r.ok ? { ok: true, message: r.message } : { ok: false, message: r.message };
};
const id = z.string().regex(/^\d{5,25}$/);
const uuid = z.string().uuid();

// ---------------------------------------------------------------------------------------
// On / off, settings
// ---------------------------------------------------------------------------------------
export async function setScale(on: boolean): Promise<ActionResult> {
  return run(async () => {
    const u = await user();
    const enabled = z.boolean().parse(on);
    if (enabled) {
      const state = await getScaleState(u.id);
      if (!state.watched.length) return { ok: false, message: state.available.length ? "Choose the ad accounts Scale watches (Settings)." : "Connect your Meta Business portfolio in Connections first." };
    }
    const { error } = await feederDb().from("scale_settings").upsert({ user_id: u.id, enabled }, { onConflict: "user_id" });
    if (error) return { ok: false, message: dbMessage(error) };
    // Off: quiet hours / stop-loss pauses go back on now (nothing would switch them on later).
    const held = enabled ? null : await resumeHeld(u.id).catch(() => ({ resumed: 0, failed: 1 }));
    revalidatePath("/scale", "layout");
    if (held?.failed) return { ok: false, message: "Scale is off, but some ad sets it paused for quiet hours or the stop-loss couldn't be switched back on. Switch them on in the Ads tab." };
    return { ok: true, message: enabled ? "Scale is on. It checks your ads every hour." : `Scale is off. Nothing changes on your ads by itself.${held?.resumed ? ` ${held.resumed} paused for quiet hours or the stop-loss ${held.resumed > 1 ? "are" : "is"} back on.` : ""}` };
  });
}

const money = (max: number) => z.coerce.number().min(0).max(max);
const settingsInput = z.object({
  target: money(1_000_000).refine((v) => v >= 1, "At least Rs 1"),
  mode: z.enum(["suggest", "auto"]),
  step: z.coerce.number().int().min(5).max(50),
  winner: z.coerce.number().int().min(30).max(100),
  loser: z.coerce.number().int().min(100).max(300),
  kill: z.coerce.number().int().min(120).max(500),
  min_results: z.coerce.number().int().min(1).max(50),
  max_budget: money(10_000_000).nullable(),
  daily_cap: money(100_000_000).nullable(),
  min_budget: money(1_000_000),
  cooldown_h: z.coerce.number().int().min(24).max(168),
  learn_h: z.coerce.number().int().min(24).max(168),
  rules: z.object({ budget_up: z.boolean(), budget_down: z.boolean(), pause_adset: z.boolean(), pause_ad: z.boolean(), duplicate: z.boolean(), fatigue: z.boolean(), learn: z.boolean() }),
  auto: z.object({ budget_up: z.boolean(), budget_down: z.boolean(), pause: z.boolean(), duplicate: z.boolean() }),
  stop_loss: z.boolean(),
  quiet: z.object({ on: z.boolean(), from: z.coerce.number().int().min(0).max(23), to: z.coerce.number().int().min(0).max(23) }),
  fx: z.coerce.number().min(0.01).max(100_000),
  accounts: z.array(id).max(50),
  skip: z.array(id).max(200),
});
export type ScaleSettingsInput = z.input<typeof settingsInput>;

export async function saveScaleSettings(input: ScaleSettingsInput): Promise<ActionResult> {
  return run(async (): Promise<ActionResult> => {
    const u = await user();
    const v = settingsInput.parse(input);
    if (v.quiet.on && v.quiet.from === v.quiet.to) return { ok: false, message: "Quiet hours need a start and an end.", fieldErrors: { "quiet.to": "Different from the start" } };
    if (v.max_budget !== null && v.max_budget < v.min_budget) return { ok: false, message: "The highest budget must be above the lowest.", fieldErrors: { max_budget: "Above the lowest budget" } };
    const avail = new Set((await availableAccounts(u.id)).map((a) => a.id));
    if (v.accounts.some((a) => !avail.has(a))) return { ok: false, message: "Pick ad accounts from Connections.", fieldErrors: { accounts: "Not available" } };
    const settings = readSettings(v);
    const { error } = await feederDb().from("scale_settings").upsert({ user_id: u.id, settings }, { onConflict: "user_id" });
    if (error) return { ok: false, message: dbMessage(error) };
    revalidatePath("/scale", "layout");
    return { ok: true, message: "Saved. Scale uses these settings from its next check." };
  });
}

/** "Sync now": read Facebook and run the rules for this seller (also when Scale is off: suggestions only). */
export async function syncNow(): Promise<ActionResult> {
  return run(async () => {
    const u = await user();
    const db = feederDb();
    await db.from("scale_settings").upsert({ user_id: u.id }, { onConflict: "user_id", ignoreDuplicates: true });
    const { data: claimed } = await db.rpc("scale_claim", { p_limit: 1, p_user: u.id });
    if (!Array.isArray(claimed) || !claimed.length) return { ok: true, message: "Scale is already checking your ads. Look again in a minute." };
    let r: Awaited<ReturnType<typeof runSeller>> | undefined;
    try {
      r = await runSeller(u.id, { manual: true, deadline: Date.now() + 100_000 });
    } finally {
      await db.rpc("scale_release", { p_user: u.id, p_problem: r ? r.general : "Something went wrong. It tries again within the hour." });
    }
    revalidatePath("/scale", "layout");
    if (!r) return { ok: false, message: "Something went wrong. Try again in a minute." };
    if (!r.synced && r.problem) return { ok: false, message: r.accounts > 1 ? "Scale couldn't read your ad accounts. The reason is at the top of the page." : r.problem };
    const parts = [r.suggestions ? `${r.suggestions} suggestion${r.suggestions > 1 ? "s" : ""}` : "nothing to change right now", r.applied ? `${r.applied} change${r.applied > 1 ? "s" : ""} made` : ""].filter(Boolean);
    const read = r.synced < r.accounts ? `Read ${r.synced} of your ${r.accounts} ad accounts (the others: see the top of the page)` : "Your ads are read";
    return { ok: true, message: `${read}: ${parts.join(", ")}.` };
  });
}

// ---------------------------------------------------------------------------------------
// Suggestions and changes
// ---------------------------------------------------------------------------------------
export async function applySuggestion(actionId: string): Promise<ActionResult> {
  return run(async () => done(await applyAction((await user()).id, uuid.parse(actionId), "seller")));
}

export async function dismissSuggestion(actionId: string): Promise<ActionResult> {
  return run(async () => {
    const u = await user();
    const { data } = await feederDb().from("scale_actions").update({ status: "dismissed", decided_at: new Date().toISOString() }).eq("user_id", u.id).eq("id", uuid.parse(actionId)).eq("status", "suggested").select("id");
    revalidatePath("/scale", "layout");
    return data?.length ? { ok: true, message: "Dismissed. Scale suggests it again only if the numbers still say so tomorrow." } : { ok: false, message: "No longer suggested. Reload the page." };
  });
}

export async function undoChange(actionId: string): Promise<ActionResult> {
  return run(async () => done(await undoAction((await user()).id, uuid.parse(actionId))));
}

/** The object, if it is the seller's. */
async function mine(userId: string, objectId: string) {
  const { data } = await feederDb().from("scale_objects").select("*").eq("user_id", userId).eq("id", id.parse(objectId)).maybeSingle();
  if (!data) throw new AccessError("Not found. Sync again.");
  return data as { id: string; account_id: string; level: "campaign" | "adset" | "ad"; name: string | null; adset_id: string | null; daily_budget: number | null; status: string | null };
}

/** Ads tab: a new daily budget (LKR) on an ad set / campaign. */
export async function setBudget(objectId: string, lkr: number): Promise<ActionResult> {
  return run(async () => {
    const u = await user();
    const o = await mine(u.id, objectId);
    if (o.level === "ad" || !(Number(o.daily_budget) > 0)) return { ok: false, message: "This has no daily budget of its own." };
    const state = await getScaleState(u.id);
    const acc = state.watched.find((a) => a.id === o.account_id);
    const rate = rateOf(state.settings, acc?.currency ?? "LKR");
    const v = z.coerce.number().min(1).max(100_000_000).parse(lkr);
    const want = Math.round(v / rate);
    const before = Number(o.daily_budget);
    if (want === before) return { ok: true, message: "That's already the budget." };
    const aid = await newAction(u.id, {
      account_id: o.account_id, object_id: o.id, level: o.level, object_name: o.name, kind: "budget_set", rule: "seller",
      reason: `Set by you: ${rs(before * rate)} → ${rs(want * rate)} a day.`, before: { daily_budget: before }, after: { daily_budget: want }, source: "seller",
    });
    return done(await applyAction(u.id, aid, "seller"));
  });
}

/** Ads tab: pause or switch on. */
export async function setStatus(objectId: string, on: boolean): Promise<ActionResult> {
  return run(async () => {
    const u = await user();
    const o = await mine(u.id, objectId);
    const kind = on ? "resume" : "pause";
    const aid = await newAction(u.id, {
      account_id: o.account_id, object_id: o.id, level: o.level, object_name: o.name, kind, rule: "seller",
      reason: on ? "Switched on by you." : "Paused by you.", before: { status: on ? "PAUSED" : "ACTIVE" }, after: { status: on ? "ACTIVE" : "PAUSED" }, source: "seller",
    });
    return done(await applyAction(u.id, aid, "seller"));
  });
}

/** Ads tab: copy a winning ad into a fresh ad set. */
export async function duplicateAd(adId: string): Promise<ActionResult> {
  return run(async () => {
    const u = await user();
    const o = await mine(u.id, adId);
    if (o.level !== "ad" || !o.adset_id) return { ok: false, message: "Only an ad can be duplicated here." };
    const aid = await newAction(u.id, {
      account_id: o.account_id, object_id: o.id, level: "ad", object_name: o.name, kind: "duplicate", rule: "seller",
      reason: "Duplicated by you into a fresh ad set.", before: { adset_id: o.adset_id }, after: { adset_id: o.adset_id, ad_id: o.id }, source: "seller",
    });
    return done(await applyAction(u.id, aid, "seller"));
  });
}

/** Ads tab: Scale leaves this campaign alone (or looks after it again). */
export async function skipCampaign(campaignId: string, skip: boolean): Promise<ActionResult> {
  return run(async () => {
    const u = await user();
    const cid = id.parse(campaignId);
    const db = feederDb();
    const { data: row } = await db.from("scale_settings").select("settings").eq("user_id", u.id).maybeSingle();
    const s = readSettings(row?.settings);
    const next = readSettings({ ...s, skip: skip ? [...new Set([...s.skip, cid])] : s.skip.filter((x) => x !== cid) });
    const { error } = await db.from("scale_settings").upsert({ user_id: u.id, settings: next }, { onConflict: "user_id" });
    if (error) return { ok: false, message: dbMessage(error) };
    if (skip) await db.from("scale_actions").update({ status: "expired" }).eq("user_id", u.id).eq("status", "suggested").in("object_id", (await db.from("scale_objects").select("id").eq("user_id", u.id).eq("campaign_id", cid)).data?.map((x) => String(x.id)) ?? []);
    revalidatePath("/scale", "layout");
    return { ok: true, message: skip ? "Scale leaves this campaign alone." : "Scale looks after this campaign again." };
  });
}
