// Retexia Bulk create (Feeder and MetaFlow): which product a lead form is for, decided before the
// courier file is built, so a new dated copy of a form never stops the file:
//   * the same form with another date ("Pet Shampoo 12/09-1") is the product its earlier copy was;
//   * an Instant Form Retexia knows (picked once, or made by Autopublish) carries its item code;
//   * what the worker can't place comes back as "which product?" (pre-picked when Retexia can guess);
//   * all of it read by the Feeder worker's own code (n8n/feeder-bulk-import.json), run here.
//
//   pnpm db:test   (or: node scripts/test-bulk-match.mjs)
import { readFileSync } from "node:fs";
import { baseKey, indexes, norm, readUnknown, resolveName, withNames } from "../apps/panels/lib/feeder/bulk/match.ts";
import { leadsCsv, leadsFileName } from "../apps/panels/lib/feeder/bulk/leads-csv.ts";

let passed = 0;
let failed = 0;
const ok = (cond, label) => {
  if (cond) passed++;
  else failed++;
  console.log(`  ${cond ? "✓" : "✗"} ${label}`);
};

// ---------------------------------------------------------------------------------------
console.log("Bulk create: names without dates");
ok(baseKey("Pet Shampoo 12/09-1") === "pet shampoo" && baseKey("Pet Shampoo 10/10") === "pet shampoo", "\"Pet Shampoo 12/09-1\" and \"Pet Shampoo 10/10\" are the same form");
ok(baseKey("Diabetic Care Guliya - Ad no 01- 12/02") === "diabetic care guliya", "\"- Ad no 01- 12/02\" goes too");
ok(baseKey("Fat Burn Booster 12/11 - Copy 2") === "fat burn booster" && baseKey("Aloe 2026-12-11 v2") === "aloe", "copies, ISO dates and v2 too");
ok(baseKey("Ayora Fat Burn 30 tablets") === "ayora fat burn 30 tablets" && baseKey("Pet Shampoo 200ml") === "pet shampoo 200ml" && baseKey("Diabetic Care 1340") === "diabetic care 1340", "pack sizes and product numbers stay");
ok(baseKey("ආයුර්වේද දියවැඩියා සුව බෙහෙත 12/11") === norm("ආයුර්වේද දියවැඩියා සුව බෙහෙත"), "Sinhala names keep their letters");

const P = (id, name, forms = [], aliases = []) => ({ product_id: String(id), product_ID_Feeder: String(id), product_name: name, price: "2490", delivery_fee: "350", form_names: forms.join(" | "), aliases: aliases.join(" | "), active: "TRUE" });
const list = [
  P(437, "Ayora Fat Burn 30 tablets", ["Fat Burn Booster 10/10"]),
  P(472, "Pet Shampoo 200ml", [], ["Pet Shampoo 11/02"]),
  P(433, "Ayora Diabetic Care 30 tablets"),
  P(480, "Diabetic Care Guliya", ["Guliya 1"]),
  P(481, "Aloe Gel", ["Aloe 12/01"]),
  P(482, "Aloe Soap", ["Aloe 11/20"]),
];
const idx = indexes(list);
ok(resolveName("Fat Burn Booster 12/11", idx) === 437, "a new date of their own form name finds its product");
ok(resolveName("Pet Shampoo 12/09-1", idx) === 472, "…and of another seller's form name for a Feeder product (aliases)");
ok(resolveName("Diabetic Care Guliya - Ad no 01- 12/02", idx) === 480, "…and of a product's own name");
ok(resolveName("Aloe 12/11", idx) === null, "two products with that name: not sure, the seller picks");
ok(resolveName("ආයුර්වේද දියවැඩියා සුව බෙහෙත", idx) === null && resolveName("12/11", idx) === null, "an unknown name or only a date: not sure");
ok(resolveName("Guliya 1", [indexes([...list, P(490, "Guliya 1")])[0], indexes([...list, P(490, "Guliya 1")])[1]]) === 480, "their own form name wins over another product's name (as in the worker)");

// ---------------------------------------------------------------------------------------
console.log("Bulk create: the worker's own code");
const wf = JSON.parse(readFileSync(new URL("../n8n/feeder-bulk-import.json", import.meta.url), "utf8"));
const code = (name) => wf.nodes.find((n) => n.name === name).parameters.jsCode;
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const now = new Date("2026-12-11T06:00:00Z");
const lead = (id, name) => ({ id, created_time: "2026-12-11T05:00:00+0000", ad_id: "120200000001", form_id: "777001", field_data: [{ name: "full_name", values: [name] }, { name: "phone_number", values: ["+94771234567"] }, { name: "street_address", values: ["12, Temple Rd, Kandy"] }] });

async function worker(files, products) {
  const bin = {};
  const meta = {};
  files.forEach((f, i) => {
    bin[`f${i}`] = Buffer.from(f.csv, "utf8");
    meta[`f${i}`] = { fileName: f.name };
  });
  const ctx = { helpers: { getBinaryDataBuffer: async (_i, key) => bin[key] } };
  const parsed = (await new AsyncFunction("$input", "$getWorkflowStaticData", code("Parse Lead Files")).bind(ctx)({ first: () => ({ json: {}, binary: meta }) }, () => ({})))[0].json;
  const node = (n) => ({ isExecuted: n === "Parse Lead Files", first: () => ({ json: parsed }) });
  const $now = { setZone: () => ({ toFormat: () => "2026_12_11" }) };
  const items = products.map((p, i) => ({ json: { ...p, row_number: i + 2, source: "panel" } }));
  const out = (await new AsyncFunction("$", "$input", "$now", code("Build Courier CSV"))(node, { all: () => items }, $now))[0];
  return { ...out.json, csv: out.binary ? Buffer.from(out.binary.data.data, "base64").toString("utf8") : null };
}

const fbFile = (form, leads, itemCode) => ({ name: leadsFileName(form, now), csv: leadsCsv(form, "777001", leads, itemCode) });
const before = await worker([fbFile("Fat Burn Booster 12/11", [lead("1", "Nimal Perera")])], list);
ok(before.ok === false && before.problems.length === 1, "before: a new date of a form stops the file (the error sellers saw)");

const { unknown, rest } = readUnknown(before.problems);
ok(unknown.length === 1 && rest.length === 0 && unknown[0].form === "Fat Burn Booster 12/11" && unknown[0].orders === 1 && unknown[0].file === "Fat Burn Booster 12 11_Leads_2026-12-11.csv", "the worker's problem read back as data: the form, its orders and its file");
ok(unknown[0].suggestion === "437", "…with the worker's closest product");

const tagged = await worker([fbFile("Fat Burn Booster 12/11", [lead("1", "Nimal Perera")], "437")], list);
ok(tagged.ok === true && tagged.csv.split("\r\n")[1] === "Nimal Perera,\"12, Temple Rd, Kandy\",0771234567,0771234567,2490,1,437,350", "an Instant Form Retexia knows carries its item code: the file is built on that product");

const names = new Map([["Fat Burn Booster 12/11", resolveName("Fat Burn Booster 12/11", idx)]]);
const named = await worker([fbFile("Fat Burn Booster 12/11", [lead("1", "Nimal Perera")])], withNames(list, names));
ok(named.ok === true && named.csv.includes(",437,350"), "a lead file: the name Retexia placed is sent as a form name of its product, and the file is built");

const moved = withNames(list, new Map([["Aloe 12/01", 482]]));
ok(!moved.find((p) => p.product_id === "481").form_names.includes("Aloe 12/01") && moved.find((p) => p.product_id === "482").form_names.split(" | ").includes("Aloe 12/01"), "a name picked for another product is taken off the first (one form, one product)");

const tie = await worker([fbFile("Aloe 12/01", [lead("1", "A")])], withNames(list, new Map([["Aloe 12/01", 481]])).map((p) => (p.product_id === "482" ? { ...p, form_names: "Aloe 12/01" } : p)));
const t = readUnknown(tie.problems ?? []);
ok(tie.ok === false && t.unknown.length === 1 && t.unknown[0].options.length === 2, "a name on two of their products comes back as \"which one?\" with both");

const sinhala = await worker([fbFile("ආයුර්වේද දියවැඩියා සුව බෙහෙත", [lead("1", "A"), lead("2", "B")])], list);
const s = readUnknown(sinhala.problems ?? []);
ok(s.unknown.length === 1 && s.unknown[0].form === "ආයුර්වේද දියවැඩියා සුව බෙහෙත" && s.unknown[0].orders === 2, "a Sinhala form name comes back as it is");

const cols = readUnknown(["<b>leads.csv</b>: the column read as <b>name</b> doesn't hold names…", 'Product <b>"X"</b> (2 orders in a.csv): this file has no form or product column, and its file name is not a product name, alias or form name in your products.']);
ok(cols.unknown.length === 0 && cols.rest.length === 2, "other problems (columns, a file with no form column) are shown as before");

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
