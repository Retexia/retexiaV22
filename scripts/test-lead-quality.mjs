// Scale → Lead quality: the seller's order file matched to their Instant Form leads.
//   node scripts/test-lead-quality.mjs
import { capiEvent, eventsFor, match, phoneOf, readOrders, sendable } from "../apps/panels/lib/feeder/scale/quality.ts";

let passed = 0;
let failed = 0;
const ok = (cond, label) => {
  if (cond) passed++;
  else failed++;
  console.log(`  ${cond ? "✓" : "✗"} ${label}`);
};

const NOW = new Date("2026-12-15T06:00:00Z");
const ago = (h) => new Date(NOW.getTime() - h * 3600_000).toISOString();
const cover = { from: ago(24 * 6), to: ago(0), full: true };
const lead = (id, phone, product, hours = 72, form = "f1") => ({ id, created_time: ago(hours), form_id: form, ad_id: "a1", product, phone: phoneOf(phone) });
const file = (rows) => readOrders(["#Invoice,Waybill,Name,Address,Phone,Delivery,Product Name,Status,Action", ...rows].join("\n"));
const P = "Joint Pain Relief  Plus +  30ml";
const FORM = "Joint Pain Relief Plus + 30ml";

console.log("Phones");
ok(["0771234567", "771234567", "94771234567", "+94 77 123 4567", "0094771234567"].every((p) => phoneOf(p).key === "94771234567"), "07, 7, 947, +947 and 00947 are one number");
ok(phoneOf("0012345678").kind === "damaged" && phoneOf("0012345678").tail === "12345678", "00 + 8 digits is a damaged phone");
ok(phoneOf("").kind === "missing" && phoneOf("0112345678").kind === "missing", "empty or landline: no phone");

console.log("Reading the file");
const f1 = file([`1,W1,Some Name,Some Street,0771111111,X,${P},Dispatched Order,TrackView`, `2,-,N,"A, B",0772222222,X,${P},Pending,View`, `3,-,N,A,0773333333,X,${P},Lost in post,View`]);
ok(f1.orders.length === 3 && !JSON.stringify(f1).includes("Some Name") && !JSON.stringify(f1).includes("Some Street"), "names and addresses are dropped");
ok(f1.unknownStatuses.join() === "Lost in post", "an unknown status is listed, not guessed");
ok(readOrders("a,b\n1,2").problem?.includes("phone"), "a file without a phone column is refused");

console.log("Matching");
const leads = [lead("1001", "+94771111111", FORM), lead("1002", "+94772222222", FORM), lead("1003", "+94774444444", FORM), lead("1004", "+94775555555", "Other product")];
let m = match(file([`1,W,N,A,0771111111,X,${P},Dispatched Order,T`, `2,-,N,A,0772222222,X,${P},Pending,V`]), leads, cover, NOW);
ok(m.decisions.find((d) => d.lead === "1001")?.status === "Converted" && m.decisions.find((d) => d.lead === "1002")?.status === "Intake", "Dispatched = Converted, Pending = Intake, by phone and product");
ok(m.notQualified.join() === "1003", "a lead with no order, product in file, older than 48 h: Not qualified");
ok(!m.notQualified.includes("1004"), "not when its product isn't in the file");
m = match(file([`1,W,N,A,0771111111,X,${P},Cancel Order,T`, `2,W,N,A,0771111111,X,${P},Pending,T`, `3,W,N,A,0771111111,X,${P},Packed,T`]), leads, cover, NOW);
ok(m.decisions.filter((d) => d.lead === "1001").length === 1 && m.decisions[0].status === "Converted", "three orders, one lead: Converted wins");
m = match(file([`1,W,N,A,0771111111,X,${P},Cancel Order,T`, `2,W,N,A,0771111111,X,${P},Pending,T`]), leads, cover, NOW);
ok(m.decisions[0].status === "Intake", "then Intake beats Lost");
m = match(file([`1,W,N,A,0775555555,X,${P},Out Confirm,T`]), leads, cover, NOW);
ok(m.decisions[0]?.lead === "1004" && m.decisions[0].flags.includes("product_mismatch"), "same phone, other product: counted and flagged");
m = match(file([`1,W,N,A,0771111111,X,${P},Duplicate Order,T`, `2,W,N,A,0771111111,X,${P},Out Confirm,T`]), leads, cover, NOW);
ok(m.decisions[0].status === "Converted" && !m.review.length, "a duplicate follows the customer's other order");
m = match(file([`1,W,N,A,0771111111,X,${P},Duplicate Order,T`]), leads, cover, NOW);
ok(m.review[0]?.kind === "duplicate_only" && !m.decisions.length && !m.notQualified.includes("1001"), "a duplicate alone goes to review, and its lead isn't Not qualified");
m = match(file([`1,W,N,A,0071111111,X,${P},Packed,T`]), leads, cover, NOW);
ok(!m.notQualified.includes("1001") && m.review[0]?.kind === "damaged_phone" && m.review[0].leads.join() === "1001" && !m.decisions.length, "a damaged phone shows its possible lead and waits");
m = match(file([`1,W,N,A,0071111111,X,${P},Packed,T`]), leads, cover, NOW, { 2: "1001" });
ok(m.decisions[0]?.lead === "1001" && m.decisions[0].status === "Converted", "once confirmed, it counts");
const twice = [lead("2001", "+94776666666", FORM, 100), lead("2002", "+94776666666", FORM, 60)];
m = match(file([`1,W,N,A,0776666666,X,${P},Packed,T`]), twice, cover, NOW);
ok(m.decisions[0]?.lead === "2001" && m.repeats.join() === "2002" && !m.notQualified.length, "a repeat lead of the same person stays as it is");
m = match(file([`1,W,N,A,0771111111,X,${P},Lost in post,T`]), leads, cover, NOW);
ok(m.review.some((r) => r.kind === "unknown_status") && !m.decisions.length, "unknown status: asked, nothing decided");
m = match(file([`1,W,N,A,0771111111,X,,Pending,T`]), leads, cover, NOW);
ok(m.review[0]?.kind === "no_product" && !m.notQualified.includes("1001"), "an order without a product isn't placed by phone alone");

console.log("Not qualified safety");
const one = file([`1,W,N,A,0771111111,X,${P},Packed,T`]);
ok(match(one, leads, { ...cover, full: false }, NOW).notQualified.length === 0, "not a full export: nobody is Not qualified");
ok(match(one, [lead("3001", "+94770000001", FORM, 20)], cover, NOW).notQualified.length === 0, "a lead under 48 hours old: not yet");
ok(match(one, [lead("3002", "+94770000002", FORM, 24 * 10)], cover, NOW).notQualified.length === 0, "a lead outside the file's dates: no");
ok(match(one, [lead("3003", "", FORM)], cover, NOW).notQualified.length === 0, "a lead without a valid phone: no");
const many = [lead("1001", "+94771111111", FORM), lead("4001", "+94770000004", FORM), lead("4002", "+94770000005", FORM)];
ok(match(one, many, cover, NOW).askAgain === true, "over half would be Not qualified: ask again");

console.log("Events");
const seen = new Date("2026-12-15T06:00:00Z");
let ev = eventsFor("1001", null, "Converted", seen, ago(30), 1);
ok(ev.map((e) => e.event_name).join() === "Intake,Converted", "a new lead: Intake once, then its status");
ev = eventsFor("1001", { status: "Converted", intake_sent: true, first_seen_at: ago(5), lead_created_at: ago(30) }, "Converted", seen, ago(30), 2);
ok(ev.length === 0, "the same file twice: nothing sent again");
ev = eventsFor("1001", { status: "Intake", intake_sent: true, first_seen_at: ago(5), lead_created_at: ago(30) }, "Lost", seen, ago(30), 2);
ok(ev.length === 1 && ev[0].event_name === "Lost" && ev[0].event_time === Math.floor(seen.getTime() / 1000), "a real change: one event, at the time it was first seen");
ok(eventsFor("1001", null, "Converted", seen, ago(24 * 8), 1).length === 0, "a lead over 7 days old when first seen: saved, not sent");
ok(!sendable({ event_time: Math.floor(seen.getTime() / 1000) - 8 * 24 * 3600 }, seen), "an approved event older than 7 days is not sent");
const e = capiEvent({ lead: "1234567890123456789", event_name: "Converted", event_time: 1, event_id: "x" });
ok(e.user_data.lead_id === "1234567890123456789" && e.action_source === "system_generated" && e.custom_data.event_source === "crm" && e.custom_data.lead_event_source === "Retexia Feeder", "the event Meta asked for, lead id as text");

console.log("Database (0064): no personal data, each event once");
{
  const { createHarness, migration, seed } = await import("./lib/harness.mjs");
  const { readFileSync } = await import("node:fs");
  const { db, as } = await createHarness();
  await db.exec(migration);
  await db.exec(seed);
  // Safe to run again.
  await db.exec(readFileSync(new URL("../supabase/migrations/0064_feeder_lead_quality.sql", import.meta.url), "utf8"));
  const q = async (sql, params) => (await db.query(sql, params)).rows;
  const user = async (email) => (await q(`insert into auth.users (email) values ($1) returning id`, [email]))[0].id;
  const a = await user("lq-a@example.com");
  const b = await user("lq-b@example.com");
  const cols = (await q(`select column_name from information_schema.columns where table_schema = 'feeder' and table_name in ('lq_leads', 'lq_events', 'lq_uploads')`)).map((r) => r.column_name);
  ok(!cols.some((c) => /phone|name$|address|email/.test(c) && c !== "file_name" && c !== "product_name" && c !== "event_name"), "no phone, name or address columns");
  const long = "120212345678901234567";
  await q(`insert into feeder.lq_leads (user_id, lead_id, lead_created_at, status) values ($1, $2, now(), 'Converted')`, [a, long]);
  ok((await q(`select lead_id from feeder.lq_leads where user_id = $1`, [a]))[0].lead_id === long, "a long lead id is kept exactly (text)");
  let refused = false;
  try { await q(`insert into feeder.lq_leads (user_id, lead_id, lead_created_at, status) values ($1, '12a45678', now(), 'Intake')`, [a]); } catch { refused = true; }
  ok(refused, "a lead id must be digits");
  refused = false;
  try { await q(`insert into feeder.lq_leads (user_id, lead_id, lead_created_at, status) values ($1, '99999999', now(), 'Qualified')`, [a]); } catch { refused = true; }
  ok(refused, "only the four statuses");
  const ins = `insert into feeder.lq_events (user_id, lead_id, dataset_id, event_name, event_time, event_id) values ($1, $2, '1883017365660877', 'Intake', now(), $3) on conflict (user_id, event_id) do nothing`;
  await q(ins, [a, long, `${long}:Intake`]);
  await q(ins, [a, long, `${long}:Intake`]);
  ok((await q(`select count(*)::int n from feeder.lq_events where user_id = $1`, [a]))[0].n === 1, "the same event twice is kept once (approving the same file twice sends nothing new)");
  const seen = (r) => r.rows[0].n;
  ok(seen(await as("authenticated", b, `select count(*)::int n from feeder.lq_leads`)) === 0 && seen(await as("authenticated", a, `select count(*)::int n from feeder.lq_leads`)) === 1, "a seller sees only their own leads");
  let wrote = false;
  try { await as("authenticated", a, `update feeder.lq_leads set status = 'Lost'`); wrote = true; } catch { /* refused */ }
  ok(!wrote || (await q(`select status from feeder.lq_leads where lead_id = $1`, [long]))[0].status === "Converted", "sellers can't change statuses themselves (only the panel)");
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
