// Retexia Feeder → Bulk create reads Facebook Instant Form leads itself (0059):
//   * leads become the CSV Leads Center would give, and the Feeder worker reads it (its own code, run here);
//   * each build takes only new leads (no lead twice, none skipped in the same second);
//   * the allow-list lets the panel read a form's leads, and nothing more, the same as the n8n gateway;
//   * the position table keeps no lead data and customers can only read their own.
//
//   pnpm db:test   (or: node scripts/test-bulk-leads.mjs)
import { readFileSync } from "node:fs";
import { createHarness, migration, seed } from "./lib/harness.mjs";
import { cursorAfter, fresh, isWindow, leadError, leadFilter, leadsCsv, leadsFileName, sinceFor, unix } from "../apps/panels/lib/feeder/bulk/leads-csv.ts";
import { metaAllowed } from "../apps/panels/lib/feeder/meta-allow.ts";

const { db, ok, expectError, as, summary } = await createHarness();

// ---------------------------------------------------------------------------------------
console.log("Bulk create: which leads a build takes");
const now = new Date("2026-12-07T10:00:00Z");
ok(sinceFor(null, "new", now) === "2026-12-06T10:00:00.000Z", "a form never read before starts with its last 24 hours");
ok(sinceFor({ pulled_until: "2026-12-05T08:00:00Z", edge_ids: [], leads_count: 3 }, "new", now) === "2026-12-05T08:00:00.000Z", "…then from the newest lead already in a courier file");
ok(sinceFor({ pulled_until: "2026-12-07T08:00:00Z", edge_ids: [], leads_count: 3 }, "3", now) === "2026-12-04T10:00:00.000Z", "\"Last 3 days\" takes them all again");
ok(isWindow("new") && isWindow("7") && !isWindow("30") && !isWindow(undefined), "only the periods on the screen");
ok(leadFilter("2026-12-05T08:00:00Z")[0].value === unix("2026-12-05T08:00:00Z") - 1 && leadFilter("2026-12-05T08:00:00Z")[0].field === "time_created", "Facebook's filter starts one second early (that second is sorted out by id)");

const L = (id, t, extra = {}) => ({ id, created_time: t, form_id: "5550001", field_data: [{ name: "full_name", values: ["Nimal Perera"] }, { name: "phone_number", values: ["+94771234567"] }, { name: "street_address", values: ["12, Temple Rd, Kandy"] }], ...extra });
const edge = "2026-12-05T08:00:00+0000";
const got = fresh([L("3", "2026-12-05T09:00:00+0000"), L("1", edge), L("2", edge), L("3", "2026-12-05T09:00:00+0000"), L("0", "2026-12-05T07:59:59+0000")], "2026-12-05T08:00:00Z", ["1"]);
ok(got.map((l) => l.id).join() === "2,3", "only new leads: not the one already taken in that second, not older ones, each once, oldest first");

const c1 = cursorAfter(null, got);
ok(c1.pulled_until === "2026-12-05T09:00:00.000Z" && c1.edge_ids.join() === "3", "after a courier file: the newest lead's time and its id are remembered");
const c2 = cursorAfter(c1, [L("4", "2026-12-05T09:00:00+0000")]);
ok(c2.pulled_until === c1.pulled_until && c2.edge_ids.sort().join() === "3,4", "another lead in that same second joins the ids (so neither comes again)");
const c3 = cursorAfter(c2, [L("9", "2026-12-01T09:00:00+0000")]);
ok(c3.pulled_until === c2.pulled_until && c3.edge_ids.join() === c2.edge_ids.join(), "re-taking older leads (\"Last 7 days\") never moves the position back");
ok(cursorAfter(null, []).pulled_until === null, "no leads: nothing remembered");
const next = fresh([L("3", "2026-12-05T09:00:00+0000"), L("4", "2026-12-05T09:00:00+0000"), L("5", "2026-12-05T09:00:01+0000")], c2.pulled_until, c2.edge_ids);
ok(next.map((l) => l.id).join() === "5", "the next build takes only the lead that came after");

// ---------------------------------------------------------------------------------------
console.log("Bulk create: the CSV, read by the Feeder worker's own code");
const leads = [
  L("1201", "2026-12-07T08:01:00+0000", { ad_name: "Ayora – video 1", adset_name: "Kandy 25-55", campaign_name: "Ayora Diabetic Care", is_organic: false, platform: "fb" }),
  L("1202", "2026-12-07T08:05:00+0000", { field_data: [{ name: "full_name", values: ['Saman "Kumara"'] }, { name: "phone_number", values: ["0712345678"] }, { name: "street_address", values: ["No 4,\nMain St, Galle"] }, { name: "ඔබට_අවශ්‍ය_ප්‍රමාණය", values: ["2", "3"] }] }),
];
const csv = leadsCsv("Ayora Diabetic Care - Form 3", "5550001", leads);
ok(csv.startsWith("﻿id,created_time,ad_id,ad_name,adset_id,adset_name,campaign_id,campaign_name,form_id,form_name,is_organic,platform,full_name,phone_number,street_address,ඔබට_අවශ්‍ය_ප්‍රමාණය\r\n"), "Leads Center's columns, then each question (Sinhala too) in order");
ok(csv.includes('"Saman ""Kumara"""') && csv.includes('"No 4,\nMain St, Galle"') && csv.includes('"2, 3"'), "quotes, commas, new lines and several answers are kept safely");
ok(leadsFileName("Ayora: Diabetic/Care", now) === "Ayora Diabetic Care_Leads_2026-12-07.csv", "the file name Leads Center would give (the worker reads the product from it too)");

const wf = JSON.parse(readFileSync(new URL("../n8n/feeder-bulk-import.json", import.meta.url), "utf8"));
const parse = wf.nodes.find((n) => n.name === "Parse Lead Files").parameters.jsCode;
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const files = { f0: Buffer.from(csv, "utf8") };
const ctx = { helpers: { getBinaryDataBuffer: async (_i, key) => files[key] } };
const run = new AsyncFunction("$input", "$getWorkflowStaticData", parse).bind(ctx);
const out = (await run({ first: () => ({ json: {}, binary: { f0: { fileName: leadsFileName("Ayora Diabetic Care - Form 3", now) } } }) }, () => ({})))[0].json;
ok(out.problems.length === 0 && out.pending.length === 0 && out.files[0]?.columns === "auto", "the worker finds every column by itself (no AI needed)");
const [a, b] = out.leads;
ok(out.leads.length === 2 && a.lead_id === "1201" && a.name === "Nimal Perera" && a.phone_number === "+94771234567" && a.address === "12, Temple Rd, Kandy", "name, phone, address and lead id come through");
ok(a.form_name === "Ayora Diabetic Care - Form 3" && !a.form_from_file && b.name === 'Saman "Kumara"' && b.address.includes("Galle"), "the form name (for your products) and the tricky cells too");

// ---------------------------------------------------------------------------------------
console.log("Bulk create: Facebook calls");
const P = "987654321";
const read = { action: "meta_page", method: "GET", page_id: P, path: "5550001/leads", params: { fields: "id,created_time,field_data", limit: 500, filtering: leadFilter("2026-12-05T08:00:00Z"), after: "abc" } };
ok(metaAllowed(read) === null, "reading a form's leads is allowed (fields, limit, filter, next page)");
ok(metaAllowed({ ...read, method: "POST" }) !== null && metaAllowed({ ...read, params: { ...read.params, access_token: "x" } }) !== null && metaAllowed({ ...read, action: "meta" }) !== null, "…only reading, only those options, only with the Page's token");
ok(metaAllowed({ action: "meta_page", method: "GET", page_id: P, path: `${P}/leadgen_forms`, params: { fields: "id,name,status,leads_count,created_time", limit: 200 } }) === null, "listing the Page's forms is allowed");
const gw = JSON.parse(readFileSync(new URL("../n8n/feeder-autopublish.json", import.meta.url), "utf8"));
const config = new AsyncFunction("$input", gw.nodes.find((n) => n.name === "Config").parameters.jsCode);
const n8n = async (body) => (await config({ first: () => ({ json: { body } }) }))[0].json.kind !== "refused";
ok((await n8n(read)) && !(await n8n({ ...read, method: "POST" })) && !(await n8n({ ...read, params: { ...read.params, access_token: "x" } })), "the n8n gateway agrees (partner-way sellers)");
ok(/Leads access/.test(leadError({ error: { code: 200, message: "Requires leads_retrieval permission" } })), "a permissions refusal tells the seller where to fix it");

// ---------------------------------------------------------------------------------------
console.log("Bulk create: the position table (0059)");
await db.exec(migration);
await db.exec(seed);
for (let i = 0; i < 2; i++) await db.exec(readFileSync(new URL("../supabase/migrations/0059_feeder_lead_pulls.sql", import.meta.url), "utf8"));
const q = async (sql, params) => (await db.query(sql, params)).rows;
const cols = (await q(`select column_name from information_schema.columns where table_schema = 'feeder' and table_name = 'lead_pulls' order by ordinal_position`)).map((r) => r.column_name);
ok(cols.join() === "user_id,form_id,page_id,form_name,pulled_until,edge_ids,leads_count,updated_at", "0059: only the position per form (no names, phones or addresses); safe to run twice");
const user = async (email) => (await q(`insert into auth.users (email) values ($1) returning id`, [email]))[0].id;
const A = await user("amaya@example.com");
const B = await user("kasun@example.com");
await as("service_role", null, `insert into feeder.lead_pulls (user_id, form_id, page_id, form_name, pulled_until, edge_ids, leads_count) values ($1, '5550001', $2, 'Form 3', now(), '{1201}', 12), ($3, '5550002', $2, 'Other', now(), '{}', 3)`, [A, P, B]);
ok((await as("authenticated", A, `select form_id from feeder.lead_pulls`)).rows.map((r) => r.form_id).join() === "5550001", "a seller sees only their own forms");
await expectError(() => as("authenticated", A, `update feeder.lead_pulls set pulled_until = null`), "…and can't change them (only Retexia does, after a courier file)", /permission denied/);
await expectError(() => as("service_role", null, `insert into feeder.lead_pulls (user_id, form_id, page_id) values ($1, 'abc', $2)`, [A, P]), "form ids are Facebook ids", /check/);

summary();
