// Retexia Feeder → Scale (0057): the rules (apps/panels/lib/feeder/scale/rules.ts), Facebook's answers
// (parse.ts) and the database part (package, settings, fair claiming, one open suggestion, who reads what).
//
//   pnpm db:test   (or: node scripts/test-scale.mjs)
import { createHarness, migration, seed } from "./lib/harness.mjs";
import { addDays, bestTimes, DEFAULTS, dueResumes, evaluate, localDay, nextLocal, readSettings, segments, verdict, windows } from "../apps/panels/lib/feeder/scale/rules.ts";
import { dayRow, formatOf, fromMinor, hourRow, objectRow, resultsOf, segmentRow, toMinor } from "../apps/panels/lib/feeder/scale/parse.ts";
import { metaAllowed } from "../apps/panels/lib/feeder/meta-allow.ts";
import { registerHooks } from "node:module";
// view.ts imports "./rules" the way the app does (no extension): resolve it to rules.ts here.
registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx);
    } catch (e) {
      if (/^\.\.?\//.test(spec) && !/\.\w+$/.test(spec)) return next(`${spec}.ts`, ctx);
      throw e;
    }
  },
});
const { toItem, totals, tree, trend, winnersAndLeaks } = await import("../apps/panels/lib/feeder/scale/view.ts");
const L = await import("../apps/panels/lib/feeder/scale/learn.ts");

const { db, ok, expectError, as, summary } = await createHarness();

// ---------------------------------------------------------------------------------------
console.log("Scale: settings");
const s = readSettings(null);
ok(s.target === 100 && s.mode === "suggest" && s.step === 20 && s.auto.duplicate === false && !s.quiet.on, "defaults: Rs 100 target, Suggest mode, 20% steps, duplicates never automatic");
const odd = readSettings({ target: "abc", step: 90, winner: 150, loser: 120, kill: 100, quiet: { on: true, from: 3, to: 3 }, accounts: ["123456", "x", "123456"], max_budget: null });
ok(odd.target === 100 && odd.step === 50 && odd.kill > odd.loser && odd.winner < odd.loser, "odd values are clamped and kept in order (winner < loser < pause)");
ok(!odd.quiet.on && odd.accounts.join() === "123456" && odd.max_budget === null, "quiet hours need two different hours; account ids cleaned; no cap stays no cap");

// ---------------------------------------------------------------------------------------
console.log("Scale: Facebook's answers");
ok(resultsOf([{ action_type: "lead", value: "7" }, { action_type: "onsite_conversion.lead_grouped", value: "7" }, { action_type: "link_click", value: "40" }]).leads === 7, "leads aren't counted twice (lead + lead_grouped)");
ok(resultsOf([{ action_type: "onsite_conversion.messaging_conversation_started_7d", value: "5" }]).msgs === 5, "WhatsApp chats started count as results");
ok(fromMinor("150000", "LKR") === 1500 && toMinor(1800, "LKR") === "180000" && fromMinor("5000", "JPY") === 5000, "budgets: cents ↔ rupees (and currencies without cents)");
const dr = dayRow({ ad_id: "1111111", adset_id: "2222222", campaign_id: "3333333", spend: "512.40", impressions: "9000", reach: "6000", clicks: "200", inline_link_clicks: "120", actions: [{ action_type: "lead", value: "6" }], date_start: "2026-12-01" }, "999999");
ok(dr.spend === 512.4 && dr.leads === 6 && dr.link_clicks === 120 && dr.day === "2026-12-01", "an insights row becomes a day row");
ok(hourRow({ hourly_stats_aggregated_by_advertiser_time_zone: "13:00:00 - 13:59:59", spend: "40", actions: [{ action_type: "lead", value: "1" }], date_start: "2026-12-01" }, "9").hour === 13, "the hour comes from the breakdown");
ok(segmentRow({ age: "35-44", gender: "female", spend: "10" }, "age_gender", "9").key === "35-44|female", "segments get a stable key");
const ad = objectRow({ id: "1111111", name: "Diabetic – video", status: "ACTIVE", effective_status: "ACTIVE", adset_id: "2222222", campaign_id: "3333333", creative: { thumbnail_url: "https://x/y.jpg", object_story_spec: { video_data: { message: "Hello", title: "T" } } } }, "ad", "999999", "LKR");
ok(ad.adset_id === "2222222" && ad.body === "Hello" && ad.title === "T" && ad.daily_budget === null, "an ad keeps its ad set, text and picture");
ok(objectRow({ id: "2222222", daily_budget: "100000" }, "adset", "999999", "LKR").daily_budget === 1000, "an ad set's budget in rupees");
ok(ad.format === "video" && formatOf({ object_type: "PHOTO" }) === "image" && formatOf({ object_story_spec: { link_data: { child_attachments: [{}, {}] } } }) === "carousel" && formatOf({}) === "other", "an ad's format: video, photo, carousel");
ok(readSettings(null).rules.learn === true && readSettings({ rules: { learn: false } }).rules.learn === false, "learning from past ads is on unless switched off");

// ---------------------------------------------------------------------------------------
console.log("Scale: the rules");
// "Now": 2026-12-06 10:00 in Colombo (04:30 UTC). Today = 2026-12-06.
const NOW = new Date("2026-12-06T04:30:00Z");
const TODAY = localDay(NOW, "Asia/Colombo");
ok(TODAY === "2026-12-06" && addDays(TODAY, -1) === "2026-12-05", "days are the ad account's own days");
ok(nextLocal(NOW, "Asia/Colombo", 0).toISOString() === "2026-12-06T18:30:00.000Z", "the next midnight in Colombo");
const ACC = [{ account_id: "999999", name: "Test", currency: "LKR", timezone: "Asia/Colombo" }];
const OLD = "2026-11-01T00:00:00+0530";
const o = (id, level, extra = {}) => ({ id, account_id: "999999", level, campaign_id: "C1", adset_id: level === "ad" ? extra.adset_id ?? "S1" : level === "adset" ? id : null, name: id, status: "ACTIVE", effective_status: "ACTIVE", daily_budget: null, lifetime_budget: null, frequency_7d: 1.2, created_time: OLD, ...extra });
/** n days back from yesterday: spend and leads per day for one ad. */
const days = (adId, adsetId, perDay, back = 7, campaign = "C1") =>
  Array.from({ length: back }, (_, i) => ({ account_id: "999999", ad_id: adId, adset_id: adsetId, campaign_id: campaign, day: addDays(TODAY, -(i + 1)), spend: perDay[0], impressions: 2000, reach: 1500, clicks: 50, link_clicks: 30, leads: perDay[1], msgs: 0 }));
const run = (objects, dayRows, settings = {}, actions = [], now = NOW) => evaluate({ now, settings: readSettings(settings), accounts: ACC, objects, days: dayRows, actions });

// A winner: Rs 1,000 a day, 16 leads a day = Rs 62.5 a lead.
let objs = [o("C1", "campaign"), o("S1", "adset", { daily_budget: 1000 }), o("A1", "ad"), o("A2", "ad")];
let rows = [...days("A1", "S1", [600, 10]), ...days("A2", "S1", [400, 6])];
let out = run(objs, rows);
let up = out.find((x) => x.kind === "budget_up");
ok(up && up.object_id === "S1" && up.after.daily_budget === 1200 && !up.auto, "an ad set under target for 3 days gets +20% (Rs 1,000 → Rs 1,200), as a suggestion");
ok(/Rs 63 a lead/.test(up.reason) && /Rs 1,000 → Rs 1,200/.test(up.reason), "the reason says why, in rupees");
ok(run(objs, rows, { mode: "auto" }).find((x) => x.kind === "budget_up").auto, "Auto mode applies it by itself");
ok(!run(objs, rows, { max_budget: 1000 }).some((x) => x.kind === "budget_up"), "never above the highest budget");
ok(run(objs, rows, { max_budget: 1100 }).find((x) => x.kind === "budget_up").after.daily_budget === 1100, "…and stops at it");
ok(!run(objs, rows, {}, [{ object_id: "S1", kind: "budget_up", rule: "budget_up", status: "done", created_at: "2026-12-05T10:00:00Z", done_at: "2026-12-05T10:00:00Z", after: {} }]).some((x) => x.kind === "budget_up"), "not twice within 48 hours");
const young = (created) => [o("C1", "campaign"), o("S1", "adset", { daily_budget: 1000, created_time: created }), o("A1", "ad"), o("A2", "ad")];
ok(!run(young("2026-12-05T00:00:00+0530"), rows).some((x) => x.rule === "budget_up"), "a new ad set is left to learn (72 hours)…");
ok(run(young("2026-12-05T00:00:00+0530"), rows).find((x) => x.rule === "budget_full")?.after.daily_budget === 1200, "…unless it already spends its whole budget at Rs 63 a lead (budget_full, after its first day)");
ok(!run(young("2026-12-06T00:00:00+0530"), rows).some((x) => x.kind === "budget_up"), "nothing at all in its first day");
ok(!run(objs.map((x) => (x.level === "ad" ? { ...x, frequency_7d: 4 } : x)), rows).some((x) => x.kind === "budget_up"), "not when people have seen the ads too often (frequency 3.5+)");
ok(!run(objs, [...rows, { ...rows[0], day: TODAY, spend: 300, leads: 0 }]).some((x) => x.kind === "budget_up"), "not on a day that's going badly (Rs 300 spent today, nothing yet)");
ok(!run(objs.map((x) => (x.id === "C1" ? { ...x, effective_status: "PAUSED" } : x)), rows).length, "nothing in a paused campaign");
const numObjs = [o("3000001", "campaign", { campaign_id: "3000001" }), o("S1", "adset", { daily_budget: 1000, campaign_id: "3000001" }), o("A1", "ad", { campaign_id: "3000001" }), o("A2", "ad", { campaign_id: "3000001" })];
const numRows = [...days("A1", "S1", [600, 10], 7, "3000001"), ...days("A2", "S1", [400, 6], 7, "3000001")];
ok(run(numObjs, numRows).length && !run(numObjs, numRows, { skip: ["3000001"] }).length, "nothing in a campaign Scale must leave alone");
ok(run(objs, rows, { daily_cap: 1100 }).find((x) => x.kind === "budget_up").after.daily_budget === 1100, "all budgets together stay under the daily cap");

// Over target: Rs 1,000 a day, 7 leads = Rs 143 a lead → -20%.
rows = [...days("A1", "S1", [500, 4]), ...days("A2", "S1", [500, 3])];
out = run(objs, rows);
const down = out.find((x) => x.kind === "budget_down");
ok(down && down.after.daily_budget === 800 && !out.some((x) => x.kind === "pause" && x.level === "adset"), "Rs 143 a result for 3 days: -20% (Rs 1,000 → Rs 800), not a pause");
ok(run(objs, rows, { min_budget: 900 }).find((x) => x.kind === "budget_down").after.daily_budget === 900, "never below the lowest budget");

// Very bad: Rs 1,000 a day, 2 leads a day = Rs 500 a lead → pause the ad set.
rows = [...days("A1", "S1", [500, 1]), ...days("A2", "S1", [500, 1])];
out = run(objs, rows);
ok(out.some((x) => x.kind === "pause" && x.object_id === "S1" && x.rule === "pause_adset") && !out.some((x) => x.kind === "budget_down"), "Rs 500 a result for a week: the ad set is paused");

// An ad that only spends, next to a good one.
rows = [...days("A1", "S1", [600, 10]), ...days("A2", "S1", [60, 0])];
out = run(objs, rows);
ok(out.some((x) => x.kind === "pause" && x.object_id === "A2" && x.rule === "pause_ad"), "an ad that spent Rs 420 with no result is paused");
ok(!run([o("C1", "campaign"), o("S1", "adset", { daily_budget: 1000 }), o("A2", "ad")], days("A2", "S1", [60, 0])).some((x) => x.object_id === "A2" && x.kind === "pause"), "…but never the last ad of an ad set");
ok(run(objs, rows, {}, [], NOW).some((x) => x.kind === "budget_up"), "and the good ad's ad set still grows");

// A clear winner ad → duplicate suggestion (never automatic by default).
rows = [...days("A1", "S1", [300, 6]), ...days("A2", "S1", [300, 3])];
out = run(objs, rows, { mode: "auto" });
const dup = out.find((x) => x.kind === "duplicate");
ok(dup && dup.object_id === "A1" && dup.before.adset_id === "S1" && !dup.auto, "a winning ad (42 results at Rs 50) is suggested for a fresh ad set, not copied automatically");
ok(!run(objs, rows, {}, [{ object_id: "A1", kind: "duplicate", rule: "duplicate", status: "done", created_at: "2026-12-03T00:00:00Z", done_at: "2026-12-03T00:00:00Z", after: {} }]).some((x) => x.kind === "duplicate"), "not again within 7 days");
ok(!run([...objs.filter((x) => x.id !== "S1"), o("S1", "adset", { daily_budget: 1000, name: "Diabetic (Scale copy)" })], rows).some((x) => x.kind === "duplicate"), "a copy isn't copied again");

// Off to a cheap start: 2 leads in the last 3 days at Rs 50 (half the target) → 2 copies, even while learning.
const fresh = [o("C1", "campaign"), o("S1", "adset", { daily_budget: 550 }), o("A1", "ad", { created_time: "2026-12-04T12:00:00+0530" }), o("A2", "ad")];
const startRows = (spend, leads) => [...days("A1", "S1", [spend, leads], 1), ...days("A2", "S1", [300, 0], 1)];
let early = run(fresh, startRows(100, 2)).find((x) => x.kind === "duplicate" && x.object_id === "A1");
ok(early && early.after.copies === 2 && /Two copies/.test(early.reason) && /2 leads in the last 3 days at Rs 50/.test(early.reason), "2 leads at Rs 50 each: duplicate into 2 fresh ad sets, even while the ad learns");
early = run(fresh, startRows(120, 2)).find((x) => x.kind === "duplicate" && x.object_id === "A1");
ok(early && early.after.copies === 1, "at Rs 60 a lead (under 60% of the target): 1 copy");
ok(!run(fresh, startRows(140, 2)).some((x) => x.kind === "duplicate" && x.object_id === "A1"), "at Rs 70 a lead after 1 day: not yet");
ok(!run(fresh, startRows(50, 1)).some((x) => x.kind === "duplicate" && x.object_id === "A1"), "1 lead is luck, not a winner");

// Running out of money while cheap: Rs 550 budget, Rs 500 spent today with 6 leads (Rs 83) → +20%.
const fullObjs = [o("C1", "campaign"), o("S1", "adset", { daily_budget: 550 }), o("A1", "ad"), o("A2", "ad")];
const today = (spend, leads) => [{ account_id: "999999", ad_id: "A1", adset_id: "S1", campaign_id: "C1", day: TODAY, spend, impressions: 3000, reach: 2000, clicks: 40, link_clicks: 30, leads, msgs: 0 }];
const past = [...days("A1", "S1", [200, 2], 3), ...days("A2", "S1", [200, 2], 3)]; // Rs 400 a day: under 90% of the budget
let full = run(fullObjs, [...past, ...today(500, 6)]).find((x) => x.rule === "budget_full");
ok(full && full.kind === "budget_up" && full.after.daily_budget === 660 && /Today this ad set spent Rs 500 of its Rs 550 budget at Rs 83 a lead/.test(full.reason), "Rs 500 of a Rs 550 budget spent at Rs 83 a lead: +20% (Rs 550 → Rs 660)");
ok(!run(fullObjs, [...past, ...today(500, 4)]).some((x) => x.rule === "budget_full"), "not when today's leads cost more than the target (Rs 125)");
ok(!run(fullObjs, [...past, ...today(400, 6)]).some((x) => x.rule === "budget_full"), "not when much of the budget is left (Rs 400 of Rs 550)");
const raised = (h) => [{ object_id: "S1", kind: "budget_up", rule: "budget_full", status: "done", created_at: new Date(NOW.getTime() - h * 3_600_000).toISOString(), done_at: new Date(NOW.getTime() - h * 3_600_000).toISOString(), after: {} }];
ok(!run(fullObjs, [...past, ...today(500, 6)], {}, raised(10)).some((x) => x.rule === "budget_full") && run(fullObjs, [...past, ...today(500, 6)], {}, raised(30)).some((x) => x.rule === "budget_full"), "at most once in 24 hours (raised 10 hours ago: no; 30 hours ago: yes)");
ok(run(fullObjs, [...past, ...today(500, 6)], { mode: "auto" }).find((x) => x.rule === "budget_full").auto, "Auto mode raises it by itself (like any budget raise)");

// Lead campaigns and chat campaigns.
const { onlyChannel, channels } = await import("../apps/panels/lib/feeder/scale/rules.ts");
const mix = {
  objects: [o("CL", "campaign", { campaign_id: "CL", objective: "OUTCOME_LEADS" }), o("CW", "campaign", { campaign_id: "CW", objective: "OUTCOME_ENGAGEMENT" }), o("AL", "ad", { campaign_id: "CL" }), o("AW", "ad", { campaign_id: "CW" })],
  days: [
    { account_id: "999999", ad_id: "AL", adset_id: "S1", campaign_id: "CL", day: TODAY, spend: 1000, impressions: 1, reach: 1, clicks: 1, link_clicks: 1, leads: 10, msgs: 9 },
    { account_id: "999999", ad_id: "AW", adset_id: "S2", campaign_id: "CW", day: TODAY, spend: 500, impressions: 1, reach: 1, clicks: 1, link_clicks: 1, leads: 0, msgs: 8 },
    { account_id: "999999", ad_id: "AX", adset_id: "S3", campaign_id: "CX", day: TODAY, spend: 300, impressions: 1, reach: 1, clicks: 1, link_clicks: 1, leads: 0, msgs: 4 },
  ],
};
const lo = onlyChannel(mix);
ok(lo.days.length === 1 && lo.days[0].leads === 10 && lo.days[0].msgs === 0, "a lead campaign counts its leads only (its 9 WhatsApp chats aren't leads)");
ok(!lo.objects.some((x) => x.campaign_id === "CW") && channels(mix.objects, mix.days).get("CX") === "chats", "WhatsApp campaigns (by objective, or by what they bring) stay out of the lead view");
ok(onlyChannel(mix, "chats").days.every((d) => d.leads === 0) && onlyChannel(mix, "chats").days.length === 2, "the chat view (coming soon) counts chats only");
ok(run(fullObjs, [...days("A1", "S1", [250, 3], 3), ...days("A2", "S1", [250, 3], 3)]).find((x) => x.rule === "budget_full" && /Yesterday this ad set spent Rs 500/.test(x.reason)), "yesterday's spend counts too (Rs 500 of Rs 550 at Rs 83)");

// Every ad account on its own.
{
  const { accountBoard } = await import("../apps/panels/lib/feeder/scale/view.ts");
  const accs = [{ account_id: "111111", name: "One", currency: "LKR", timezone: "Asia/Colombo" }, { account_id: "222222", name: "Two", currency: "LKR", timezone: "Asia/Colombo" }];
  const ob = (id, level, acc, extra = {}) => ({ ...o(id, level, extra), account_id: acc });
  const objects = [ob("C1", "campaign", "111111"), ob("S1", "adset", "111111", { daily_budget: 550 }), ob("A1", "ad", "111111"), ob("C2", "campaign", "222222", { campaign_id: "C2" }), ob("S2", "adset", "222222", { campaign_id: "C2", daily_budget: 1000 }), ob("A2", "ad", "222222", { campaign_id: "C2", adset_id: "S2" })];
  const dd = [...days("A1", "S1", [500, 10], 7).map((d) => ({ ...d, account_id: "111111" })), ...days("A2", "S2", [900, 3], 7, "C2").map((d) => ({ ...d, account_id: "222222" }))];
  const actions = [{ id: "x", account_id: "222222", object_id: "S2", level: "adset", object_name: "S2", kind: "budget_down", rule: "budget_down", reason: "r", status: "suggested", score: 50, before: {}, after: {}, result: {} }];
  const watched = [{ id: "111111", name: "One", last_sync_at: NOW.toISOString(), sync_problem: null }, { id: "222222", name: "Two", last_sync_at: "2026-12-05T00:00:00Z", sync_problem: null }];
  const b = accountBoard({ accounts: accs, objects, days: dd, actions }, readSettings({}), watched, NOW, new Map([["A1", 4]]));
  const one = b.find((x) => x.id === "111111"), two = b.find((x) => x.id === "222222");
  ok(one.periods.y.spend === 500 && one.periods.y.results === 10 && one.periods.y.cost === 50 && two.periods.y.cost === 300, "each account's own spend, leads and cost per lead (Rs 50 and Rs 300 yesterday)");
  ok(one.budget === 550 && two.budget === 1000 && one.running === 1, "each account's daily budgets and running campaigns");
  ok(one.orders === 4 && two.orders === 0 && two.suggestions.length === 1 && !one.suggestions.length, "orders from Lead quality and suggestions land on the right account");
  ok(!one.stale && two.stale, "an account not read for 2 hours is marked");
}
ok(hourRow({ hourly_stats_aggregated_by_advertiser_time_zone: "09:00:00 - 09:59:59", spend: "40", actions: [{ action_type: "lead", value: "2" }, { action_type: "onsite_conversion.messaging_conversation_started_7d", value: "3" }], date_start: "2026-12-01" }, "9").results === 2, "best times count leads, not chats");

// Campaign budget (CBO): the campaign's budget is the one that changes.
objs = [o("C1", "campaign", { daily_budget: 2000 }), o("S1", "adset"), o("S2", "adset"), o("A1", "ad"), o("A2", "ad", { adset_id: "S2" })];
rows = [...days("A1", "S1", [1000, 16]), ...days("A2", "S2", [1000, 16])];
up = run(objs, rows).find((x) => x.kind === "budget_up");
ok(up && up.object_id === "C1" && up.level === "campaign" && up.after.daily_budget === 2400, "with a campaign budget, the campaign gets +20%");
rows = [...days("A1", "S1", [1000, 16]), ...days("A2", "S2", [1000, 1])];
out = run([o("C1", "campaign", { daily_budget: 2000 }), o("S1", "adset"), o("S2", "adset"), o("A1", "ad"), o("A2", "ad", { adset_id: "S2" })], rows);
ok(out.some((x) => x.kind === "pause" && x.object_id === "S2"), "and a losing ad set inside it is paused");
ok(!out.some((x) => x.kind === "budget_down" && x.object_id === "C1"), "…without also cutting the campaign budget (that would starve the winner)");
ok(run(objs, [...days("A1", "S1", [1000, 6]), ...days("A2", "S2", [1000, 6])]).some((x) => x.kind === "budget_down" && x.object_id === "C1"), "a campaign over target with no ad set to pause gets a lower budget");
const afterPause = [o("C1", "campaign", { daily_budget: 2000 }), o("S1", "adset"), o("S2", "adset", { status: "PAUSED", effective_status: "PAUSED" }), o("A1", "ad"), o("A2", "ad", { adset_id: "S2" })];
out = run(afterPause, rows);
ok(!out.some((x) => x.kind === "budget_down") && out.find((x) => x.kind === "budget_up")?.object_id === "C1", "once the loser is paused, the campaign is judged on what still runs (and grows)");
ok(run([o("C1", "campaign"), o("S1", "adset", { daily_budget: 1000 }), o("A1", "ad"), o("A2", "ad", { status: "PAUSED", effective_status: "PAUSED" })], [...days("A1", "S1", [600, 10]), ...days("A2", "S1", [600, 0])]).some((x) => x.kind === "budget_up" && x.object_id === "S1"), "an ad set whose money-losing ad is paused can grow again");

// Tired ad: clicks fell, cost up, seen often.
objs = [o("C1", "campaign"), o("S1", "adset", { daily_budget: 1000 }), o("A1", "ad", { frequency_7d: 3.2 }), o("A2", "ad")];
rows = [
  ...Array.from({ length: 3 }, (_, i) => ({ account_id: "999999", ad_id: "A1", adset_id: "S1", campaign_id: "C1", day: addDays(TODAY, -(i + 1)), spend: 500, impressions: 3000, reach: 900, clicks: 20, link_clicks: 12, leads: 3, msgs: 0 })),
  ...Array.from({ length: 7 }, (_, i) => ({ account_id: "999999", ad_id: "A1", adset_id: "S1", campaign_id: "C1", day: addDays(TODAY, -(i + 8)), spend: 500, impressions: 3000, reach: 2500, clicks: 90, link_clicks: 60, leads: 8, msgs: 0 })),
  ...days("A2", "S1", [300, 4], 14),
];
ok(run(objs, rows).some((x) => x.kind === "fatigue" && x.object_id === "A1"), "a tired ad (clicks 2% → 0.4%, cost Rs 63 → Rs 167) gets a new-version warning");
ok(/2\.0% to 0\.4%/.test(run(objs, rows).find((x) => x.kind === "fatigue")?.reason ?? ""), "click rates with one decimal (2.0% to 0.4%)");

// Stop-loss and quiet hours (opt-in), and their resumes.
objs = [o("C1", "campaign"), o("S1", "adset", { daily_budget: 1000 }), o("A1", "ad"), o("A2", "ad")];
rows = [...days("A1", "S1", [500, 4]), ...days("A2", "S1", [500, 3]), { account_id: "999999", ad_id: "A1", adset_id: "S1", campaign_id: "C1", day: TODAY, spend: 450, impressions: 2000, reach: 1500, clicks: 10, link_clicks: 5, leads: 0, msgs: 0 }];
const noon = new Date("2026-12-06T07:30:00Z"); // 13:00 Colombo
ok(!run(objs, rows, {}, [], noon).some((x) => x.rule === "stop_loss"), "stop-loss is off unless switched on");
const sl = run(objs, rows, { stop_loss: true }, [], noon).find((x) => x.rule === "stop_loss");
ok(sl && sl.auto && sl.after.resume_at === "2026-12-06T18:30:00.000Z", "stop-loss: Rs 450 today with nothing → paused until midnight");
const night = new Date("2026-12-06T20:00:00Z"); // 01:30 Colombo
const qh = run(objs, rows, { quiet: { on: true, from: 0, to: 6 } }, [], night).find((x) => x.rule === "quiet");
ok(qh && qh.auto && qh.after.resume_at === "2026-12-07T00:30:00.000Z", "quiet hours 00:00–06:00: paused at 01:30, back at 06:00");
const paused = [{ object_id: "S1", kind: "pause", rule: "quiet", status: "done", created_at: night.toISOString(), done_at: night.toISOString(), after: { resume_at: "2026-12-07T00:30:00.000Z" } }];
const pausedObjs = objs.map((x) => (x.id === "S1" ? { ...x, status: "PAUSED", effective_status: "PAUSED" } : x));
ok(!dueResumes(new Date("2026-12-07T00:00:00Z"), paused, pausedObjs).length, "not resumed before 06:00");
ok(dueResumes(new Date("2026-12-07T00:32:00Z"), paused, pausedObjs)[0]?.kind === "resume", "resumed after 06:00");
ok(!dueResumes(new Date("2026-12-07T00:32:00Z"), paused, objs).length, "…unless the seller already switched it on");

// Verdicts.
const w = windows(days("A1", "S1", [300, 6]), TODAY);
ok(verdict(w, 100, s, { active: true, ageH: 500 }) === "winner" && verdict(w, 100, s, { active: false, ageH: 500 }) === "paused", "winner / paused labels");
ok(verdict(windows(days("A1", "S1", [300, 1]), TODAY), 100, s, { active: true, ageH: 500 }) === "bad", "Rs 300 a result is bad");

// Best times: nights cost Rs 300 a result, days Rs 50.
const hours = [];
for (let d = 1; d <= 14; d++) for (let h = 0; h < 24; h++) hours.push({ account_id: "999999", day: addDays(TODAY, -d), hour: h, spend: h < 5 ? 60 : 50, impressions: 100, link_clicks: 2, results: h < 5 ? (d % 5 === 0 ? 1 : 0) : 1 });
const t = bestTimes(hours, s, () => "LKR");
ok(t.quiet && t.quiet.from === 0 && t.quiet.to === 5, "the quiet stretch 00:00–05:00 is found");
ok(t.best && t.best.cost === 50 && t.daysCovered === 14, "and the cheapest 6 hours");
const seg = segments([
  { account_id: "999999", kind: "age_gender", key: "45-54|female", spend: 2000, impressions: 0, link_clicks: 0, results: 40 },
  { account_id: "999999", kind: "age_gender", key: "18-24|male", spend: 1500, impressions: 0, link_clicks: 0, results: 3 },
], "age_gender", s, () => "LKR");
ok((await import("../apps/panels/lib/feeder/scale/rules.ts")).segmentLabel("placement", "audience_network|an_classic") === "Audience Network", "placement names aren't doubled");
ok(seg[0].label === "Women 45-54" && seg[0].verdict === "best" && seg[1].verdict === "waste", "audiences: Women 45-54 at Rs 50 is best, Men 18-24 at Rs 500 is waste");

// ---------------------------------------------------------------------------------------
console.log("Scale: what the pages show");
{
  const objs2 = [o("C1", "campaign"), o("S1", "adset", { daily_budget: 1000 }), o("A1", "ad"), o("A2", "ad"), o("A3", "ad", { effective_status: "PAUSED", status: "PAUSED" })];
  const rows2 = [...days("A1", "S1", [600, 10]), ...days("A2", "S1", [400, 0]), { ...days("A1", "S1", [200, 3])[0], day: TODAY }];
  const data = { accounts: ACC, objects: objs2, days: rows2 };
  const t2 = totals(data, readSettings({}), NOW);
  ok(t2.d7.spend === 7000 && t2.d7.results === 70 && t2.d7.cost === 100 && t2.today.results === 3, "totals: 7 days Rs 7,000 for 70 results = Rs 100 each; today apart");
  const tr = trend(data, readSettings({}), NOW, 30);
  ok(tr.length === 30 && tr.at(-1).day === TODAY && tr.at(-2).spend === 1000 && tr.at(-2).cost === 100, "the trend ends today, a point a day");
  const tree2 = tree(data, readSettings({}), NOW, new Map([["A1", { orders: 4 }]]));
  const set = tree2[0].adsets[0];
  ok(tree2.length === 1 && set.row.budget === 1000 && set.ads.length === 2 && set.ads[0].id === "A1", "campaign → ad set → ads (busiest first); a paused ad with no spend is left out");
  ok(set.ads[0].verdict === "winner" && set.ads[1].verdict === "bad" && set.row.orders7 === 4, "each with a verdict, and WhatsApp orders add up");
  const wl = winnersAndLeaks(tree2, readSettings({}));
  ok(wl.winners[0]?.id === "A1" && wl.leaks[0]?.id === "A2" && wl.waste === 2800, "best ads, money leaks, and Rs 2,800 spent with nothing");
  const item = toItem({ id: "x", kind: "budget_up", rule: "budget_up", level: "adset", object_name: "S", reason: "", before: {}, after: {}, result: {}, status: "suggested", source: "rule", score: 1, error: null, undo_of: null, created_at: "", decided_at: null, done_at: null, account_id: "1", object_id: "2" }, readSettings({ mode: "auto" }), true);
  ok(item.auto && !toItem({ ...item, status: "suggested", source: "rule", result: {}, before: {}, after: {} }, readSettings({}), true).auto, "\"applies by itself\" only in Auto mode with Scale on");
}

// ---------------------------------------------------------------------------------------
console.log("Scale: learning from past ads");
{
  const P = [
    { id: 1, name: "Ayora Arthritis Oil 30ml", aliases: [] },
    { id: 2, name: "Ayora Gastric Care 30Tablets", aliases: ["බඩේ"] },
    { id: 3, name: "Joint Pain Relief Plus + 30ml", aliases: [] },
  ];
  const match = L.productMatcher(P);
  ok(match("Arthritis Oil – video 2")?.id === 1 && match("Joint Pain | Lead form")?.id === 3, "an ad's product from its names (rare words count most)");
  ok(match("Ayora new ad") === null && match("Test campaign") === null && match("Care plus offer") === null, "a word every product shares (or says nothing) isn't enough");
  ok(match("Gastric – WhatsApp · Broad")?.id === 2 && match("Gastric vs Arthritis test") === null, "a word only one product has is enough (two products named: neither)");
  ok(match("බඩේ අමාරුවට")?.id === 2, "the product's other names (and the seller's form names) match too");
  ok(L.outcomeOf({ spend: 600, results: 8, cost: 75 }, 100, true) === "winner" && L.outcomeOf({ spend: 400, results: 1, cost: 400 }, 100, true) === "loser" && L.outcomeOf({ spend: 150, results: 1, cost: 150 }, 100, true) === "open", "an ad is judged once it had a fair chance");
  const tt = L.traitsOf("සන්ධි වේදනාවට 🌿 Rs 2,500 only");
  ok(tt.sinhala && tt.price && tt.emoji && tt.short && L.traitsOf("") === null, "an ad's text: Sinhala, price, emoji, length");
  ok(!L.traitsOf("කකුල් රුදාවට සුවයක්").price && L.traitsOf("රු. 2500 යි").price && L.traitsOf("2500/= only").price && !L.traitsOf("Order now, 24 hours").price, "a price is a price (not the syllable රු in a word)");

  // 20 past ads, each 7 days: winners (Arthritis, video, Sinhala) get 2% clicks and Rs 60 results; losers (Gastric, photo, English) 0.4% and Rs 300.
  const objs = [], rows = [];
  for (let i = 0; i < 20; i++) {
    const win = i % 2 === 0;
    const start = addDays(TODAY, -(62 - i * 2));
    const id = `90000${String(i).padStart(2, "0")}`;
    const prod = (win && i !== 18) || (!win && i === 19) ? "Arthritis Oil" : "Gastric Care";
    objs.push(o(id, "ad", { adset_id: `S${i}`, campaign_id: `C${i}`, name: `${prod} ad ${i}`, effective_status: "PAUSED", status: "PAUSED", created_time: `${start}T08:00:00+0530`, format: win ? "video" : "image", body: win ? "සන්ධි වේදනාවට සුවයක්" : "Relief for your stomach, order now" }));
    for (let d = 0; d < 7; d++) rows.push({ account_id: "999999", ad_id: id, adset_id: `S${i}`, campaign_id: `C${i}`, day: addDays(start, d), spend: 300, impressions: 2000, reach: 1500, clicks: 60, link_clicks: win ? 40 : 8, leads: win ? 5 : 1, msgs: 0 });
  }
  // The first ad started 10 days before the stored days: its first days aren't known.
  objs[0].created_time = `${addDays(TODAY, -72)}T08:00:00+0530`;
  // Two new ads in one ad set, since yesterday: one starts like the winners, one like the losers.
  const yday = addDays(TODAY, -1);
  objs.push(o("9100001", "ad", { adset_id: "SY", campaign_id: "CY", name: "Arthritis Oil new", created_time: `${yday}T08:00:00+0530`, format: "video" }));
  objs.push(o("9100002", "ad", { adset_id: "SY", campaign_id: "CY", name: "Gastric Care new", created_time: `${yday}T08:00:00+0530`, format: "image" }));
  rows.push({ account_id: "999999", ad_id: "9100001", adset_id: "SY", campaign_id: "CY", day: yday, spend: 150, impressions: 2000, reach: 1500, clicks: 50, link_clicks: 40, leads: 2, msgs: 0 });
  rows.push({ account_id: "999999", ad_id: "9100002", adset_id: "SY", campaign_id: "CY", day: yday, spend: 160, impressions: 2000, reach: 1500, clicks: 20, link_clicks: 8, leads: 0, msgs: 0 });
  rows.push({ account_id: "999999", ad_id: "9100002", adset_id: "SY", campaign_id: "CY", day: TODAY, spend: 40, impressions: 500, reach: 400, clicks: 4, link_clicks: 2, leads: 0, msgs: 0 });

  const all = L.lives({ accounts: ACC, objects: objs, days: rows, products: P, links: new Map([["9000018", 1]]) }, s, NOW, 90);
  const byAd = new Map(all.map((a) => [a.id, a]));
  ok(all.length === 22 && byAd.get("9000000").outcome === "winner" && byAd.get("9000001").outcome === "loser" && byAd.get("9100002").outcome === "open", "each ad's life: winners, losers, and new ones still open");
  ok(byAd.get("9000018").product_id === 1 && byAd.get("9000002").product_id === 1 && byAd.get("9000003").product_id === 2, "Autopublish's launches name the product for sure; names match the rest");
  ok(byAd.get("9000000").early === null && byAd.get("9000004").early?.spend === 600, "first days only when the ad started inside the stored days");

  const best = L.top(all, s, 10);
  ok(best.length === 10 && best.every((a) => a.outcome === "winner") && best[0].rank === 1 && best[0].under, "the top 10 are the winners, ranked");
  const lucky = L.top([{ ...byAd.get("9000000"), id: "lucky", win: { spend: 80, results: 2, cost: 40, impressions: 1, link_clicks: 0, ctr: 0 } }, { ...byAd.get("9000002"), id: "steady", win: { spend: 2400, results: 40, cost: 60, impressions: 1, link_clicks: 0, ctr: 0 } }], s, 10);
  ok(lucky[0].id === "steady", "40 results at Rs 60 rank above 2 lucky ones at Rs 40");

  const prods = L.products(all, s);
  const arth = prods.find((p) => p.id === 1), gas = prods.find((p) => p.id === 2);
  ok(arth.chance > 0.7 && gas.chance < 0.3 && arth.winners === 10, "a product's chance that a new ad wins, from its past ads");

  const m = L.learn(all, s);
  ok(m.ready && m.judged === 19 && m.checked === 19, "Scale learns once it has 12+ judged ads with their first days");
  ok(m.right / m.checked >= 0.9 && L.trusted(m), "checked on each past ad (learning from the others): right 9 times in 10 or more");
  const pred = L.predict(all, m, s);
  const good = pred.find((x) => x.ad.id === "9100001"), bad = pred.find((x) => x.ad.id === "9100002");
  ok(good?.label === "likely_winner" && bad?.label === "likely_costly" && bad.p < 0.15, "new ads: one likely winner, one likely costly");
  ok(typeof bad.because === "string" && bad.because.length > 10, `…with the reason in words ("${bad.because}")`);

  const tr = L.traits(all, s);
  ok(tr.some((t) => t.title === "Format" && t.better === "Video ads") && tr.some((t) => t.title === "Language" && t.better === "Sinhala text"), "what the winners share: video, Sinhala");
  ok(L.advice(prods, tr, s).some((x) => /Arthritis/.test(x)) && L.advice(prods, tr, s).some((x) => /Gastric/.test(x)), "next steps: grow the product that wins, fix the one that doesn't");

  const ctx = { objects: objs, actions: [], already: [], now: NOW };
  const pauses = L.learnedPauses(all, m, s, ctx);
  ok(pauses.length === 1 && pauses[0].object_id === "9100002" && pauses[0].rule === "early_loser" && !pauses[0].auto, "a new ad that starts like the losers: pause it (a suggestion)");
  ok(/right on 19 of 19/.test(pauses[0].reason), "…saying how often the learning was right");
  ok(!L.learnedPauses(all, m, readSettings({ rules: { learn: false } }), ctx).length, "not when learning is switched off");
  ok(!L.learnedPauses(all, m, s, { ...ctx, objects: objs.filter((x) => x.id !== "9100001") }).length, "never the last ad of its ad set");
  ok(!L.learnedPauses(all, m, s, { ...ctx, actions: [{ object_id: "9100002", kind: "resume", rule: "seller", status: "done", created_at: NOW.toISOString(), done_at: NOW.toISOString(), after: {} }] }).length, "not an ad the seller switched back on this week");
  ok(!L.learnedPauses(all, { ...m, right: 10, checked: 19 }, s, ctx).length, "not while the learning is right less than 7 times in 10");
  const few = L.learn(all.slice(0, 8), s);
  ok(!few.ready && !L.predict(all, few, s).length, "with only a few ads it waits instead of guessing");
  ok(L.learnedPauses(all, m, readSettings({ mode: "auto" }), ctx)[0]?.auto === true, "Auto mode applies it (with pauses allowed)");
}

// ---------------------------------------------------------------------------------------
console.log("Scale: the allow-list");
ok(metaAllowed({ action: "meta", method: "POST", path: "2222222", params: { daily_budget: "120000" } }) === null, "a daily budget change is allowed");
ok(metaAllowed({ action: "meta", method: "POST", path: "2222222", params: { lifetime_budget: "1" } }) !== null, "a lifetime budget isn't");
ok(metaAllowed({ action: "meta", method: "POST", path: "2222222/copies", params: { deep_copy: false, status_option: "PAUSED", rename_options: {} } }) === null, "copying an ad set is allowed");
ok(metaAllowed({ action: "meta", method: "POST", path: "2222222/copies", params: { targeting: {} } }) !== null, "…with copy options only");

// ---------------------------------------------------------------------------------------
console.log("Scale: the database (0057)");
await db.exec(migration);
await db.exec(seed);
const q = async (sql, params) => (await db.query(sql, params)).rows;
await q(`insert into public.products (slug, code, name, short_name, status) values ('feeder', 'FDR', 'Retexia Feeder', 'Feeder', 'live') on conflict (slug) do nothing`);
const { readFileSync } = await import("node:fs");
for (const f of ["0036_feeder_autopublish.sql", "0053_feeder_prices_all_tools.sql", "0057_feeder_scale.sql"]) await db.exec(readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), "utf8"));
await db.exec(readFileSync(new URL("../supabase/migrations/0057_feeder_scale.sql", import.meta.url), "utf8"));
for (let i = 0; i < 2; i++) await db.exec(readFileSync(new URL("../supabase/migrations/0058_feeder_scale_learning.sql", import.meta.url), "utf8"));
ok((await q(`select count(*)::int n from information_schema.columns where table_schema = 'feeder' and ((table_name = 'scale_objects' and column_name = 'format') or (table_name = 'scale_accounts' and column_name = 'history_from'))`))[0].n === 2, "0058: ad formats and how far back Scale read (safe to run twice)");
const pkg = (await q(`select k.name, k.price_monthly::int m from public.packages k join public.products p on p.id = k.product_id where p.slug = 'feeder' and k.slug = 'scale'`))[0];
ok(pkg?.name === "Scale" && pkg.m === 3900, "the Scale package (LKR 3,900 a month); running the file twice is safe");
ok((await q(`select includes from public.packages where slug = 'all-tools'`))[0]?.includes.filter((x) => x === "scale").length === 1, "All tools opens Scale (once)");

const user = async (email) => (await q(`insert into auth.users (email) values ($1) returning id`, [email]))[0].id;
const A = await user("amaya@example.com");
const B = await user("kasun@example.com");
await q(`insert into feeder.scale_settings (user_id, enabled, next_run_at) values ($1, true, now() - interval '1 minute'), ($2, false, now() - interval '1 minute')`, [A, B]);
const claimed = await as("service_role", null, `select user_id from feeder.scale_claim(5)`);
ok(claimed.rows.length === 1 && claimed.rows[0].user_id === A, "the clock takes sellers with Scale on, when due");
ok((await as("service_role", null, `select user_id from feeder.scale_claim(5)`)).rows.length === 0, "…never twice at once");
ok((await as("service_role", null, `select user_id from feeder.scale_claim(1, $1)`, [B])).rows.length === 1, "Sync now works for one seller even when Scale is off");
await as("service_role", null, `select feeder.scale_release($1, 'Facebook said no')`, [A]);
const rel = (await q(`select problem, next_run_at > now() as later, locked_until from feeder.scale_settings where user_id = $1`, [A]))[0];
ok(rel.problem === "Facebook said no" && rel.later && rel.locked_until === null, "released: the problem is kept, the next run is the next hour");
await q(`update feeder.scale_settings set settings = '{"target": 90}' where user_id = $1`, [A]);
ok((await q(`select next_run_at <= now() as now_ from feeder.scale_settings where user_id = $1`, [A]))[0].now_, "new settings run straight away");
await expectError(() => as("authenticated", A, `select * from feeder.scale_claim(5)`), "sellers can't run the clock", /permission denied/);

const act = (u, obj, kind, status = "suggested") => q(`insert into feeder.scale_actions (user_id, account_id, object_id, level, kind, rule, status) values ($1, '999999', $2, 'adset', $3, 'budget_up', $4) returning id`, [u, obj, kind, status]);
await act(A, "2222222", "budget_up");
await expectError(() => act(A, "2222222", "budget_up"), "one open suggestion per ad set and kind", /duplicate key|unique/);
await act(A, "2222222", "budget_up", "done");
ok(true, "…while finished ones stay as history");
await act(B, "2222222", "budget_up");
ok((await as("authenticated", A, `select count(*)::int n from feeder.scale_actions`)).rows[0].n === 2, "a seller sees only their own suggestions and changes");
await expectError(() => as("authenticated", A, `update feeder.scale_settings set enabled = false`), "sellers change settings only through feeder.retexia.com", /permission denied/);
await expectError(() => as("authenticated", A, `insert into feeder.scale_actions (user_id, account_id, object_id, level, kind, rule) values ($1, '1', '2', 'ad', 'pause', 'x')`, [A]), "…and can't write changes", /permission denied/);
ok(DEFAULTS.target === 100, "done");

summary();
