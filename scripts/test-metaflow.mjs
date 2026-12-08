// Retexia MetaFlow (0061): Feeder's tools for any business, with its own products and its own
// courier columns. The courier rewrite (apps/panels/lib/feeder/courier.ts) and the database part
// (product and packages, own products, who sees which products, plans).
//
//   pnpm db:test   (or: node scripts/test-metaflow.mjs)
import { readFileSync } from "node:fs";
import { createHarness, migration, seed } from "./lib/harness.mjs";
import { DEFAULT_COLUMNS, isStandard, parseCsv, readColumns, readStandard, relayout, rewriteCsv, toCsv } from "../apps/panels/lib/feeder/courier.ts";

const { db, ok, expectError, as, summary } = await createHarness();

console.log("MetaFlow: the courier file in the customer's own columns");
const standard = toCsv([
  ["name", "address", "tp_1", "tp_2", "price", "qty", "item_code", "delivery"],
  ["Nimali Perera", "12, Temple Rd\nMaharagama", "0771234567", "0711234567", "2490", "2", "vcs-30", "400"],
  ['Kamal "K" Silva', "Galle", "0772223334", "0772223334", "1500", "1", "1000001", "350"],
  ["Sunil", "Kandy", "0770000000", "0770000000", "", "1", "", ""],
]);
ok(standard.startsWith("\uFEFF") && standard.includes("\r\n") && standard.includes('"12, Temple Rd\nMaharagama"') && standard.includes('"Kamal ""K"" Silva"'), "the standard file: BOM, CRLF, quotes where needed");
const rows = parseCsv(standard);
ok(rows.length === 4 && rows[1][1] === "12, Temple Rd\nMaharagama" && rows[2][0] === 'Kamal "K" Silva', "read back exactly (commas, line breaks and quotes inside cells)");
const std = readStandard(standard);
ok(std.length === 3 && std[0].item_code === "vcs-30" && std[2].price === "", "the rows by heading");
ok(isStandard(null) && isStandard(DEFAULT_COLUMNS) && !isStandard([{ header: "Name", source: "name" }]), "no layout, or the standard one: nothing to rewrite");
ok(rewriteCsv(standard, null, [], "2026-12-08") === standard, "Feeder (no layout): the file is sent as the worker made it");
const products = [
  { product_id: 1000000, name: "Vitamin C Serum", sku: "VCS-30" },
  { product_id: 1000001, name: "Aloe Gel", sku: null },
];
const cols = [
  { header: "Customer", source: "name" },
  { header: "Mobile", source: "tp_1" },
  { header: "Product", source: "product" },
  { header: "SKU", source: "item_code" },
  { header: "Qty", source: "qty" },
  { header: "Sub", source: "subtotal" },
  { header: "COD", source: "total" },
  { header: "Date", source: "date" },
  { header: "Type", source: "fixed", value: "COD" },
  { header: "Note", source: "blank" },
];
const out = relayout(std, cols, products, "2026-12-08");
ok(out[0].join("|") === "Customer|Mobile|Product|SKU|Qty|Sub|COD|Date|Type|Note", "their headings, in their order");
ok(out[1].join("|") === "Nimali Perera|0771234567|Vitamin C Serum|vcs-30|2|4980|5380|2026-12-08|COD|", "a row: the product found by its SKU (any capitals), price × qty, + delivery, the date, fixed text");
ok(out[2][2] === "Aloe Gel" && out[2][6] === "1850", "a product without SKU is found by its ID");
ok(out[3][2] === "" && out[3][5] === "" && out[3][6] === "", "no product, no price: those cells stay empty (never a made-up 0)");
const again = parseCsv(rewriteCsv(standard, cols, products, "2026-12-08"));
ok(again.length === 4 && again[1][0] === "Nimali Perera" && again[0][0] === "Customer", "the rewritten file reads back");
const clean = readColumns([{ header: "  A\nB ", source: "name" }, { header: "", source: "name" }, { header: "X", source: "secret" }, { header: "F", source: "fixed", value: "x\ny" }, "junk"]);
ok(clean.length === 2 && clean[0].header === "A B" && clean[1].value === "x y", "a saved layout is cleaned (no empty headings, unknown columns or line breaks)");
ok(readColumns([]) === null && readColumns("x") === null, "nothing usable = the standard file");

console.log("MetaFlow: the product and its packages (0061)");
await db.exec(migration);
await db.exec(seed);
const q = async (sql, params) => (await db.query(sql, params)).rows;
const f61 = readFileSync(new URL("../supabase/migrations/0061_metaflow.sql", import.meta.url), "utf8");
await db.exec(f61);
await db.exec(f61);
const mf = (await q(`select id, status, pay_online, code, onboarding_form_id from public.products where slug = 'metaflow'`))[0];
ok(mf && mf.status === "hidden" && mf.pay_online === false && mf.code === "MFL", "MetaFlow starts hidden, with no payment step; safe to run twice");
const pk = await q(`select k.slug, k.name, k.trial_days, k.trial_price::int tp, k.includes, k.price_monthly::int m, (select count(*)::int from public.package_features f where f.package_id = k.id) features
                      from public.packages k where k.product_id = $1 order by k.sort_order`, [mf.id]);
const bySlug = Object.fromEntries(pk.map((k) => [k.slug, k]));
ok(pk.length === 6 && pk.every((k) => k.trial_days === 14 && k.tp === 0 && k.features >= 6), "six packages, each free for 14 days, with their features (not doubled)");
ok(bySlug["all-tools"].includes.length === 5 && bySlug["all-tools"].m === 10900 && bySlug["lingo-feeder"].name === "Lingo" && bySlug["bulk-import-v2"].name === "Bulk create", "All tools opens the five tools; Lingo and Bulk create by their names; Feeder's prices");
ok((await q(`select count(*)::int n from public.form_fields where form_id = $1`, [mf.onboarding_form_id]))[0].n === 4, "its request form");
ok((await q(`select count(*)::int n from public.page_sections s join public.pages g on g.id = s.page_id where g.slug = 'metaflow'`))[0].n === 6, "its page on retexia.com/metaflow");

const user = async (email) => (await q(`insert into auth.users (email) values ($1) returning id`, [email]))[0].id;
const nadee = await user("nadee@example.com"); // a Feeder reseller
const ruvini = await user("ruvini@example.com"); // MetaFlow: her own shop
const dilan = await user("dilan@example.com"); // MetaFlow: another shop
const both = await user("both@example.com"); // uses both panels
const shared = (await q(`select count(*)::int n from lingo_feeder.products where owner_id is null and active`))[0].n;

console.log("MetaFlow: own products");
const save = async (u, p) => (await q(`select feeder.save_own_product($1, $2::jsonb) r`, [u, JSON.stringify(p)]))[0].r;
const serum = await save(ruvini, {
  name: "Vitamin C Serum", price: 2490, delivery_fee: 400, sku: "VCS-30",
  form_names: ["Serum Form", "serum form", " Serum Form 2 ", ""],
  ad_text: "Glowing skin in 14 days. Only Rs {price}!", long_description: "Vitamin C serum 30ml. Rs. {price} + delivery {delivery_fee}.",
  aliases: "vc serum, විටමින් සී", how_to_use: "Two drops at night.", picture_url: "https://example.com/serum.jpg",
  faqs: [{ q: "Safe for sensitive skin?", a: "Yes, patch test first." }, { q: "", a: "dropped" }],
});
ok(serum.ok && serum.product_id >= 1000000, "a product is saved in one go, with an ID from 1,000,000");
const sid = serum.product_id;
const fp = (await q(`select owner_id, sku, price::int, delivery_fee::int fee from feeder.products where product_id = $1`, [sid]))[0];
const lp = (await q(`select owner_id, ad_text, picture_url, jsonb_array_length(faqs) faqs from lingo_feeder.products where product_id = $1`, [sid]))[0];
const cp = (await q(`select form_names, price from feeder.customer_products where user_id = $1 and product_id = $2`, [ruvini, sid]))[0];
ok(fp.owner_id === ruvini && fp.sku === "VCS-30" && fp.price === 2490 && fp.fee === 400, "feeder.products: hers, with her item code, price and delivery");
ok(lp.owner_id === ruvini && /14 days/.test(lp.ad_text) && lp.faqs === 1, "lingo_feeder.products: her ad text, photo and questions (empty ones dropped)");
ok(cp.form_names.join("|") === "Serum Form|Serum Form 2" && cp.price === null, "her form names: trimmed, once each");
ok((await q(`select spaces from feeder.customers where user_id = $1`, [ruvini]))[0].spaces.join() === "metaflow", "saving makes her a MetaFlow account (never Feeder's list)");
const gel = await save(ruvini, { name: "Aloe Gel", price: 1500, form_names: ["Aloe"] });
ok(gel.ok, "a second product (nothing else needed than a name and a price)");
ok((await save(ruvini, { name: "vitamin c serum", price: 1 })).error === "name_taken", "two products can't have the same name (the courier file would be ambiguous)");
ok((await save(ruvini, { name: "Other", price: 1, sku: "vcs-30" })).error === "sku_taken", "…nor the same item code");
const clash = await save(ruvini, { name: "Other", price: 1, form_names: ["SERUM FORM"] });
ok(clash.error === "form_name_taken" && clash.detail === "Serum Form", "…nor the same form name (and it says which)");
ok((await save(dilan, { product_id: sid, name: "Taken over", price: 1 })).error === "not_found", "nobody can change another customer's product");
ok((await save(ruvini, { name: "Bad photo", price: 1, picture_url: "http://x.lk/a.jpg" })).error === "picture_url", "photos must be https links (WhatsApp downloads them)");
ok((await save(ruvini, { name: "Long", price: 1, long_description: "x".repeat(1025) })).error === "long_description", "the WhatsApp description fits a photo caption (1,024)");
const dgel = await save(dilan, { name: "Aloe Gel", price: 990, form_names: ["Aloe"] });
ok(dgel.ok && dgel.product_id !== gel.product_id, "another shop may use the same names: products are per customer");
await expectError(() => q(`insert into feeder.products (product_id, product_name, price, owner_id) values (999, 'x', 1, $1)`, [ruvini]), "own products only get IDs from 1,000,000", /products_owner_range/);
await expectError(() => q(`update feeder.customers set spaces = '{shop}' where user_id = $1`, [ruvini]), "only feeder / metaflow spaces", /customers_spaces_check/);

console.log("MetaFlow: who sees which products");
const cat = async (u) => q(`select id, name, price::int, delivery_fee::int fee, total::int, enabled, aliases from lingo_feeder.catalog($1)`, [u]);
const rc = await cat(ruvini);
ok(rc.length === 2 && rc.every((p) => p.id >= 1000000), "Lingo and Auto comment see only her own products, never Feeder's list");
const s1 = rc.find((p) => p.id === sid);
ok(s1.price === 2490 && s1.fee === 400 && s1.total === 2890 && s1.enabled && /vc serum/.test(s1.aliases), "with her price, delivery, total and other names");
ok(!(await cat(dilan)).some((p) => p.id === sid || p.id === gel.product_id), "another MetaFlow shop never sees hers");
const nc = await cat(nadee);
ok(nc.length === shared && nc.every((p) => p.id < 1000000), "a Feeder reseller (not set up yet) sees Feeder's list, and no customer's own products");
await q(`select feeder.join_space($1, 'feeder')`, [both]);
await save(both, { name: "Both Thing", price: 100 });
const bc = await cat(both);
ok(bc.length === shared + 1 && (await q(`select spaces from feeder.customers where user_id = $1`, [both]))[0].spaces.join() === "feeder,metaflow", "an account on both panels: Feeder's list and its own");
const m = (await q(`select lingo_feeder.match_products($1, 'mata vc serum eka ona', 3) m`, [ruvini]))[0].m;
ok(m[0]?.id === sid, "a chat finds her product by its other name");
ok((await q(`select lingo_feeder.match_products($1, 'vc serum', 3) m`, [dilan]))[0].m.length === 0, "…and nobody else's chat does");

const seen = async (u, sql) => (await as("authenticated", u, sql)).rows.length;
ok((await seen(dilan, `select 1 from feeder.products where owner_id is not null`)) === 1, "the API (RLS): another shop reads only its own product");
ok((await seen(ruvini, `select 1 from feeder.products where owner_id is not null`)) === 2 && (await seen(ruvini, `select 1 from feeder.products where owner_id is null`)) > 100, "…the owner reads hers, and everyone reads Feeder's list");
ok((await seen(dilan, `select 1 from lingo_feeder.products where owner_id = '${ruvini}'`)) === 0 && (await seen(ruvini, `select 1 from lingo_feeder.products where owner_id = '${ruvini}'`)) === 2, "…the same for the product details");
await expectError(() => as("authenticated", ruvini, `select feeder.save_own_product($1, '{"name":"x","price":1}'::jsonb)`, [dilan]), "saving products is for the panel only (service role)", /permission denied/);

console.log("MetaFlow: one price, editing, removing");
await q(`select lingo_feeder.ensure_seller($1, 'Ruvini Beauty')`, [ruvini]);
await q(`insert into lingo_feeder.seller_products (user_id, product_id, price) values ($1, $2, 2290)`, [ruvini, sid]);
ok((await cat(ruvini)).find((p) => p.id === sid).price === 2290 && (await q(`select price::int p from feeder.customer_products where user_id = $1 and product_id = $2`, [ruvini, sid]))[0].p === 2290, "a price set in Lingo's list is her price everywhere (0047)");
const edited = await save(ruvini, { product_id: sid, name: "Vitamin C Serum 30ml", price: 2590, delivery_fee: 400, sku: "VCS-30", form_names: ["Serum Form"] });
const after = (await cat(ruvini)).find((p) => p.id === sid);
ok(edited.ok && edited.product_id === sid && after.name === "Vitamin C Serum 30ml" && after.price === 2590, "editing in My products: the new name and price win everywhere");
ok((await q(`select ad_text from lingo_feeder.products where product_id = $1`, [sid]))[0].ad_text === null, "fields left empty are cleared (the editor sends the whole product)");
const rm = (await q(`select feeder.remove_own_product($1, $2) r`, [ruvini, gel.product_id]))[0].r;
ok(rm.ok && !(await cat(ruvini)).some((p) => p.id === gel.product_id), "a removed product leaves Lingo's list");
ok((await q(`select count(*)::int n from feeder.customer_products where product_id = $1`, [gel.product_id]))[0].n === 0 && (await q(`select active from feeder.products where product_id = $1`, [gel.product_id]))[0].active === false, "…and her products (kept, switched off, for old orders and ads)");
ok((await q(`select feeder.remove_own_product($1, $2) r`, [dilan, sid]))[0].r.error === "not_found", "nobody removes another customer's product");
ok((await save(ruvini, { name: "Aloe Gel", price: 1600, form_names: ["Aloe"] })).ok, "a removed product's name and form names can be used again");

console.log("MetaFlow: plans and trials");
await q(`update public.products set status = 'live' where slug = 'metaflow'`);
const order = async (who, slug, phone) =>
  (await as("authenticated", who, `insert into public.orders (product_id, package_id, billing_cycle, answers) values ($1, $2, 'monthly', $3::jsonb) returning id`, [mf.id, (await q(`select id from public.packages where product_id = $1 and slug = $2`, [mf.id, slug]))[0].id, JSON.stringify([{ key: "phone_number", value: phone }])])).rows[0].id;
const o = (await q(`select status, trial_ends_at from public.orders where id = $1`, [await order(ruvini, "all-tools", "0771112223")]))[0];
ok(o.status === "trial" && (new Date(o.trial_ends_at) - Date.now()) / 864e5 > 13.9, "a MetaFlow request starts its free 14 days at once");
ok((await q(`select feeder.tool_plan($1, 'scale') p`, [ruvini]))[0].p === "trial" && (await q(`select feeder.tool_plan($1, 'auto-comment') p`, [ruvini]))[0].p === "trial", "MetaFlow's All tools opens the tools for the jobs (tool_plan)");
ok((await q(`select feeder.tool_plan($1, 'scale') p`, [dilan]))[0].p === null, "…and nothing for someone without a plan");

summary();
