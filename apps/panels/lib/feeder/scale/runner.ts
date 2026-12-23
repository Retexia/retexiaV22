import "server-only";

import { feederDb } from "../db";
import { asSeller } from "../meta-connection";
import { applyAction, newAction } from "./apply";
import { briefNumbers, makeBrief } from "./brief";
import { getScaleState, leadsOnly, lingoOrders, loadHistory, loadProducts, loadScaleData } from "./data";
import { learn, learnedPauses, lives } from "./learn";
import { dueResumes, evaluate, localDay, localHour, type Suggestion } from "./rules";
import { FbProblem, syncAccount } from "./sync";

/**
 * Scale's clock. pg_cron calls /api/feeder/scale/tick every 5 minutes while a seller is due
 * (each seller once an hour, on the hour); "Sync now" runs the same for one seller.
 *   1. read each watched ad account (and once a day the hours and audiences)
 *   2. run the rules → suggestions (old ones that no longer hold expire)
 *   3. Scale on: apply what Auto mode may do, plus the opt-in pauses (stop-loss, quiet hours) and their resumes
 *   4. after 7:00, once a day: the morning brief
 */

/** Changes applied by itself per seller per run, at most. */
const MAX_AUTO = 12;

/** problem = everything for the seller (per account too); general = only what isn't about one account (those are kept on the account). */
export type RunResult = { synced: number; suggestions: number; applied: number; failed: number; problem: string | null; general: string | null; accounts: number; unfinished?: boolean };

async function saveSuggestions(userId: string, list: Suggestion[]) {
  const db = feederDb();
  const { data: open } = await db.from("scale_actions").select("id, object_id, kind, rule").eq("user_id", userId).eq("status", "suggested");
  const byKey = new Map((open ?? []).map((o) => [`${o.object_id}:${o.kind}`, o]));
  const keep = new Set<string>();
  const ids = new Map<string, string>();
  for (const s of list) {
    const key = `${s.object_id}:${s.kind}`;
    keep.add(key);
    const row = { account_id: s.account_id, object_id: s.object_id, level: s.level, object_name: s.object_name, kind: s.kind, rule: s.rule, reason: s.reason, before: s.before, after: s.after, score: s.score };
    const had = byKey.get(key);
    if (had) {
      await db.from("scale_actions").update(row).eq("id", had.id);
      ids.set(key, String(had.id));
    } else {
      const { data } = await db.from("scale_actions").insert({ user_id: userId, ...row, status: "suggested", source: "rule" }).select("id").maybeSingle();
      if (data) ids.set(key, String(data.id));
    }
  }
  // Suggestions the numbers no longer support (and the seller's own pending ones are never touched by the clock).
  const stale = (open ?? []).filter((o) => !keep.has(`${o.object_id}:${o.kind}`) && o.rule !== "seller").map((o) => String(o.id));
  if (stale.length) await db.from("scale_actions").update({ status: "expired" }).in("id", stale);
  return ids;
}

/** One seller: sync, rules, (Scale on) auto changes, brief. manual = "Sync now" (also when Scale is off: suggestions only). */
export async function runSeller(userId: string, opts: { manual?: boolean; deadline?: number } = {}): Promise<RunResult> {
  const now = new Date();
  const res: RunResult = { synced: 0, suggestions: 0, applied: 0, failed: 0, problem: null, general: null, accounts: 0 };
  const state = await getScaleState(userId);
  const s = state.settings;
  if (!state.watched.length) {
    res.problem = res.general = state.available.length ? "Choose the ad accounts Scale watches (Settings)." : "Connect your Meta Business portfolio in Connections (with ads_read and ads_management).";
    return res;
  }
  res.accounts = state.watched.length;
  const problems: string[] = [];
  // The account read longest ago first: a run cut short by the time limit never starves the same accounts.
  const order = [...state.watched].sort((x, y) => (x.last_sync_at ?? "").localeCompare(y.last_sync_at ?? ""));
  await asSeller(userId, async () => {
    for (const a of order) {
      if (opts.deadline && Date.now() > opts.deadline) {
        res.unfinished = true;
        break;
      }
      const hoursSince = (iso: string | null) => (iso ? (now.getTime() - new Date(iso).getTime()) / 3_600_000 : Infinity);
      // Hours and audiences once a day (after 3:00 in the account's time zone); ads every run.
      const deep = hoursSince(a.last_deep_at) >= 20 && (localHour(now, a.timezone) >= 3 || hoursSince(a.last_deep_at) === Infinity);
      try {
        // Older days for learning only while there's time left in this run.
        const history = !opts.deadline || opts.deadline - Date.now() > 50_000;
        await syncAccount(userId, a.id, { deep, firstTime: !a.last_sync_at, history }, now);
        res.synced++;
      } catch (e) {
        const msg = e instanceof FbProblem ? e.message : "Something went wrong reading this ad account. It tries again within the hour.";
        if (!(e instanceof FbProblem)) console.error("[scale sync]", e);
        problems.push(`${a.name ?? a.id}: ${msg}`);
        await feederDb().from("scale_accounts").update({ problem: msg.slice(0, 500) }).eq("user_id", userId).eq("account_id", a.id);
      }
    }
  });

  const data = await loadScaleData(userId, state.watched.map((a) => a.id), now);
  const list = [...evaluate({ now, settings: s, accounts: data.accounts, objects: data.objects, days: data.days, actions: data.actions }), ...dueResumes(now, data.actions, data.allObjects)];
  // What Scale learned from past ads: pause new ads that start like the seller's losers (when it has been right).
  if (s.rules.learn && s.rules.pause_ad && (!opts.deadline || Date.now() < opts.deadline - 15_000)) {
    try {
      const [history, { products, links }] = await Promise.all([loadHistory(userId, state.watched.map((a) => a.id)), loadProducts(userId)]);
      const all = lives({ accounts: data.accounts, objects: data.objects, days: leadsOnly(history, data), products, links }, s, now);
      list.push(...learnedPauses(all, learn(all, s), s, { objects: data.objects, actions: data.actions, already: list, now }));
    } catch (e) {
      console.error("[scale learn]", e);
    }
  }
  // Opt-in pauses (stop-loss, quiet hours) only happen when Scale is on; their resumes always show.
  const visible = state.enabled ? list : list.filter((x) => !(x.kind === "pause" && (x.rule === "quiet" || x.rule === "stop_loss")));
  const ids = await saveSuggestions(userId, visible);
  res.suggestions = visible.length;

  if (state.enabled) {
    const auto = visible.filter((x) => x.auto).slice(0, MAX_AUTO);
    for (const x of auto) {
      if (opts.deadline && Date.now() > opts.deadline) break;
      const id = ids.get(`${x.object_id}:${x.kind}`);
      if (!id) continue;
      const r = await applyAction(userId, id, "auto");
      if (r.ok) res.applied++;
      else res.failed++;
    }
  }

  // The morning brief, once a day after 7:00 (the first account's time zone).
  const tz = data.accounts[0]?.timezone ?? state.watched[0]?.timezone ?? "Asia/Colombo";
  const day = localDay(now, tz);
  // Only from fresh numbers: a run cut short comes back in a minute and writes it then.
  if (localHour(now, tz) >= 7 && !res.unfinished && (!opts.deadline || Date.now() < opts.deadline)) {
    const { data: had } = await feederDb().from("scale_briefs").select("day").eq("user_id", userId).eq("day", day).maybeSingle();
    if (!had) {
      try {
        const orders = await lingoOrders(userId, new Date(now.getTime() - 7 * 86_400_000).toISOString());
        await makeBrief(userId, briefNumbers(data, s, list, orders, now), day);
      } catch (e) {
        console.error("[scale brief]", e);
      }
    }
  }
  res.problem = problems.length ? problems.join(" · ").slice(0, 500) : null;
  return res;
}

/** The clock: a few due sellers, one after the other, within the time budget. */
export async function runTick(opts: { budgetMs: number }) {
  const started = Date.now();
  const deadline = started + opts.budgetMs;
  const db = feederDb();
  const { data: due, error } = await db.rpc("scale_claim", { p_limit: 5 });
  if (error) throw new Error(`scale_claim: ${error.message}`);
  const out: (RunResult & { user: string })[] = [];
  for (const row of (due ?? []) as { user_id: string }[]) {
    // No time left for this seller: unlock without moving their hour, so the next tick (5 minutes) takes them.
    if (Date.now() >= deadline) {
      await db.from("scale_settings").update({ locked_until: null }).eq("user_id", row.user_id);
      continue;
    }
    let r: RunResult;
    try {
      r = await runSeller(row.user_id, { deadline });
    } catch (e) {
      console.error("[scale tick]", e);
      const msg = "Something went wrong. It tries again within the hour.";
      r = { synced: 0, suggestions: 0, applied: 0, failed: 0, problem: msg, general: msg, accounts: 0 };
    }
    await db.rpc("scale_release", { p_user: row.user_id, p_problem: r.general });
    // Some accounts weren't read in time: run again in a minute (from the ones read longest ago).
    if (r.unfinished) await db.from("scale_settings").update({ next_run_at: new Date(Date.now() + 60_000).toISOString() }).eq("user_id", row.user_id);
    out.push({ user: row.user_id.slice(0, 8), ...r });
  }
  return { sellers: out.length, ms: Date.now() - started, runs: out };
}

/**
 * Scale switched off: what quiet hours or the stop-loss paused goes back on now (nothing would
 * switch it on later). Returns how many were switched back on.
 */
export async function resumeHeld(userId: string): Promise<{ resumed: number; failed: number }> {
  const state = await getScaleState(userId);
  const data = await loadScaleData(userId, state.watched.map((a) => a.id));
  // Far in the future: every hold is "due".
  const list = dueResumes(new Date(8.64e15), data.actions, data.allObjects);
  let resumed = 0, failed = 0;
  for (const x of list) {
    try {
      const id = await newAction(userId, { account_id: x.account_id, object_id: x.object_id, level: x.level, object_name: x.object_name, kind: "resume", rule: x.rule, reason: "Scale was switched off: back on.", before: x.before, after: x.after, source: "seller" });
      const r = await applyAction(userId, id, "auto");
      if (r.ok) resumed++;
      else failed++;
    } catch (e) {
      console.error("[scale resumeHeld]", e);
      failed++;
    }
  }
  return { resumed, failed };
}
