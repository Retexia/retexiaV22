// Free access for chosen people (0067): admin gives packages free, no end date.
//   node scripts/test-free-access.mjs
import { createHarness, migration, seed } from "./lib/harness.mjs";

const { db, ok, expectError, as, summary } = await createHarness();
await db.exec(migration);
await db.exec(seed);
await db.exec(migration); // re-runnable

const q = async (sql, params) => (await db.query(sql, params)).rows;
async function user(email, role = "customer") {
  const id = (await q(`insert into auth.users (email, raw_user_meta_data) values ($1, '{}') returning id`, [email]))[0].id;
  if (role !== "customer") await q(`update public.profiles set role = $1 where id = $2`, [role, id]);
  return id;
}
const admin = await user("admin@retexia.test", "admin");
const support = await user("support@retexia.test", "support");
const friend = await user("friend@example.com");
const other = await user("other@example.com");

const pkg = async (product, slug) => (await q(`select k.id from public.packages k join public.products p on p.id = k.product_id where p.slug = $1 and k.slug = $2`, [product, slug]))[0]?.id;
const feederAll = await pkg("metaflow", "all-tools"); // the test seed has MetaFlow, which is the same panel as Feeder
const scale = await pkg("metaflow", "scale");
await q(`update public.products set status = 'live', is_visible = true where slug = 'metaflow'`);
const lingoPro = await pkg("lingo", "pro");
ok(Boolean(feederAll && scale && lingoPro), "seed has MetaFlow All tools, Scale and Lingo Pro");

console.log("Who can give it");
await expectError(() => as("authenticated", friend, `select public.admin_give_free_access($1, $2)`, [friend, [feederAll]]), "a customer cannot give themselves free access", /admins and owners/);
await expectError(() => as("authenticated", support, `select public.admin_give_free_access($1, $2)`, [friend, [feederAll]]), "support cannot give free access", /admins and owners/);
await expectError(() => as("authenticated", admin, `select public.admin_give_free_access($1, $2)`, [friend, []]), "at least one package", /between 1 and 20/);

console.log("Giving it");
// The friend is on a Scale trial already.
await as("authenticated", friend, `insert into public.orders (product_id, package_id) select product_id, id from public.packages where id = $1`, [scale]);
const trial = (await q(`select id, status from public.orders where user_id = $1 and package_id = $2`, [friend, scale]))[0];
ok(trial?.status === "trial", "the friend started a Scale trial");

const r = (await as("authenticated", admin, `select public.admin_give_free_access($1, $2) as r`, [friend, [feederAll, scale, lingoPro]])).rows[0].r;
ok(r.given.length === 3 && r.skipped.length === 0, "three packages given");
const orders = await q(`select package_id, status, source, price_amount::float, setup_fee::float, renews_at, trial_ends_at from public.orders where user_id = $1 order by created_at`, [friend]);
ok(orders.length === 3, "the trial was turned into free access, not doubled");
ok(orders.every((o) => o.status === "active" && o.source === "gift" && o.price_amount === 0 && o.setup_fee === 0 && o.renews_at === null && o.trial_ends_at === null), "all active, free, no renewal, no trial end");

const note = await q(`select subject from public.notifications_outbox where user_id = $1 and event = 'order.created' order by created_at desc limit 1`, [friend]);
ok(note[0]?.subject?.startsWith("You have free access"), "the friend is told it is free access, not 'we received your request'");

console.log("Panels see it");
const open = await as("authenticated", friend, `select count(*)::int n from public.orders where status in ('setting_up','active','paused','trial')`);
ok(open.rows[0].n === 3, "the friend sees their three open orders (panels open them)");
ok((await as("authenticated", other, `select count(*)::int n from public.orders`)).rows[0].n === 0, "other customers see nothing");

console.log("Again");
const r2 = (await as("authenticated", admin, `select public.admin_give_free_access($1, $2) as r`, [friend, [feederAll]])).rows[0].r;
ok(r2.given.length === 0 && r2.skipped.length === 1, "giving it twice does nothing");
ok((await q(`select count(*)::int n from public.orders where user_id = $1`, [friend]))[0].n === 3, "still three orders");

summary();
