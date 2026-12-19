// Meta/TikTok review readiness (0068): Facebook Login connections, WhatsApp Embedded
// Signup storage, Meta deletion/deauthorize callbacks, website content.
//   node scripts/test-platform-review.mjs
import { createHarness, migration, seed } from "./lib/harness.mjs";

const { db, ok, expectError, as, summary } = await createHarness();
await db.exec(migration);
await db.exec(seed);
await db.exec(migration); // re-runnable

const q = async (sql, params) => (await db.query(sql, params)).rows;
const user = async (email) => (await q(`insert into auth.users (email, raw_user_meta_data) values ($1, '{}') returning id`, [email]))[0].id;
const seller = await user("seller@example.com");
const other = await user("other@example.com");
const TOKEN = "EAAB" + "x".repeat(60);
const FB_USER = "1234567890";

console.log("Connect with Facebook (Feeder, MetaFlow)");
await q(`select feeder.save_meta_login($1, '788168920380117', 'Seth Osu', $2, $3, array['ads_management','ads_read'])`, [seller, TOKEN, FB_USER]);
const conn = (await q(`select connected_via, meta_user_id, business_name, token_last4, scopes from feeder.meta_connections where user_id = $1`, [seller]))[0];
ok(conn?.connected_via === "login" && conn.meta_user_id === FB_USER && conn.business_name === "Seth Osu" && conn.scopes.length === 2, "saved as a login connection with the Facebook user");
ok((await q(`select token from feeder.meta_token($1)`, [seller]))[0]?.token === TOKEN, "token is in Vault, read only by the server function");
await expectError(() => as("authenticated", seller, `select feeder.save_meta_login($1, '788168920380117', 'x', $2, '1', '{}')`, [seller, TOKEN]), "customers cannot call save_meta_login", /permission denied/);

console.log("Connect WhatsApp (Lingo, Embedded Signup)");
await q(`select lingo.save_whatsapp_cloud($1, $2, $3)`, [seller, JSON.stringify({ waba_id: "100200300", phone_number_id: "400500600", display_phone: "+94 77 123 4567", meta_user_id: FB_USER }), TOKEN]);
ok((await q(`select lingo.whatsapp_cloud_token($1) t`, [seller]))[0].t === TOKEN, "WhatsApp token saved in Vault");
ok((await as("authenticated", seller, `select phone_number_id from lingo.whatsapp_cloud`)).rows.length === 1, "the customer sees their own number");
ok((await as("authenticated", other, `select phone_number_id from lingo.whatsapp_cloud`)).rows.length === 0, "another customer sees nothing");
await expectError(() => as("authenticated", seller, `update lingo.whatsapp_cloud set display_phone = 'x'`), "customers cannot change it directly", /permission denied/);
await expectError(() => as("authenticated", seller, `select lingo.whatsapp_cloud_token($1)`, [seller]), "customers cannot read the token", /permission denied/);

console.log("Meta deauthorize and deletion callbacks");
await expectError(() => as("anon", null, `select public.meta_platform_removed($1, 'deletion')`, [FB_USER]), "anyone on the internet cannot call it", /permission denied/);
const code = (await q(`select public.meta_platform_removed($1, 'deletion') c`, [FB_USER]))[0].c;
ok(/^[0-9a-f]{16}$/.test(code), "deletion returns a 16-character confirmation code");
ok((await q(`select count(*)::int n from feeder.meta_connections where user_id = $1`, [seller]))[0].n === 0, "Feeder connection removed");
ok((await q(`select count(*)::int n from lingo.whatsapp_cloud where user_id = $1`, [seller]))[0].n === 0, "WhatsApp number removed");
ok((await q(`select count(*)::int n from vault.secrets where secret = $1`, [TOKEN]).catch(() => [{ n: 0 }]))[0].n === 0, "tokens gone from Vault");
const status = (await as("anon", null, `select public.meta_deletion_status($1) s`, [code])).rows[0].s;
ok(status?.kind === "deletion" && status.removed.feeder_connections === 1 && status.removed.whatsapp_numbers === 1, "the public status page can read the result by code");
ok((await as("anon", null, `select public.meta_deletion_status('zzz') s`)).rows[0].s === null, "a bad code shows nothing");
ok(!JSON.stringify(await q(`select * from public.meta_deletion_requests`)).includes(FB_USER), "the Facebook user ID itself is not stored, only a hash");
await expectError(() => as("anon", null, `select * from public.meta_deletion_requests`), "the deletion log is not public", /permission denied/);

console.log("Website content");
const s = (await q(`select address, contact_email from public.site_settings where id = 1`))[0];
ok(s.address.endsWith("Battaramulla 10120, Sri Lanka") && s.contact_email === "support@retexia.com", "full address and support@ email");
ok((await q(`select count(*)::int n from public.page_sections s join public.pages p on p.id = s.page_id where p.slug = '' and s.type = 'services' and s.is_visible`))[0].n === 0, "Services section hidden on the home page");
ok((await q(`select count(*)::int n from public.navigation_items where href = '/#services' and is_visible`))[0].n === 0, "no visible link to the hidden Services section (0069)");
ok((await q(`select count(*)::int n from public.faqs where answer ilike '%QR code%'`))[0].n === 0, "no FAQ talks about linking WhatsApp with a QR code");
ok((await q(`select count(*)::int n from public.page_sections where content::text like '%Retexia (Pvt) Ltd%' or content::text like '%admin@retexia.com%'`))[0].n === 0, "no page text with the old company name or admin@ email");

summary();
