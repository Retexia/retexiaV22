// Lami's database (0073): two shops never see each other, monthly limits, one click = one order, failed orders are free.
//   node scripts/test-lami-db.mjs
import { randomUUID } from "node:crypto";
import { createHarness, migration, seed } from "./lib/harness.mjs";

const { db, ok, expectError, as, summary } = await createHarness();
await db.exec(migration);
await db.exec(seed);
await db.exec(migration); // re-runnable

const q = async (sql, params) => (await db.query(sql, params)).rows;
const user = async (email) => (await q(`insert into auth.users (email, raw_user_meta_data) values ($1, '{}') returning id`, [email]))[0].id;
const fn = async (name, ...a) => (await q(`select public.${name}(${a.map((_, i) => `$${i + 1}`).join(", ")}) as r`, a))[0].r;
const start = (u, o) => fn("lami_start", u, JSON.stringify({ click: randomUUID(), ...o }));
const finish = (job, r) => fn("lami_finish", job, JSON.stringify(r));

const a = await user("shop-a@example.com");
const b = await user("shop-b@example.com");
const stranger = await user("stranger@example.com");
await q(`insert into public.lami_access (user_id, note) values ($1, 'test A'), ($2, 'test B')`, [a, b]);
const shop = async (u, name) => (await q(`insert into public.lami_shops (owner_id, name, phone, style, rules, ready) values ($1, $2, '077 000 0000', 'Clean and minimal', 'No red.', true) returning id`, [u, name]))[0].id;
const product = async (s, name) => (await q(`insert into public.lami_products (shop_id, name, price, facts, photo_path) values ($1, $2, '1,250', 'Real fact.', $3) returning id`, [s, name, `${s}/products/x.jpg`]))[0].id;
const sa = await shop(a, "Shop A"), sb = await shop(b, "Shop B");
const pa = await product(sa, "Perfume"), pb = await product(sb, "Cake");

console.log("One click, one order");
const click = randomUUID();
const r1 = await fn("lami_start", a, JSON.stringify({ click, kind: "post", product_id: pa, wish: "Make it blue" }));
const r2 = await fn("lami_start", a, JSON.stringify({ click, kind: "post", product_id: pa }));
ok(r1.ok && r1.new && r2.ok && !r2.new && r1.job_id === r2.job_id, "the same click twice gives the same order");
ok((await q(`select count(*)::int n from public.lami_jobs`))[0].n === 1, "only one order was saved");
const theft = await fn("lami_start", b, JSON.stringify({ click, kind: "post", product_id: pb }));
ok(!theft.ok, "another shop can't reuse that click");
const c1 = await fn("lami_claim", r1.job_id), c2 = await fn("lami_claim", r1.job_id);
ok(c1.ok && !c2.ok, "n8n can take an order only once");
ok(c1.form["Business name"] === "Shop A" && c1.form["Design style"] === "Clean and minimal" && c1.form["Your own rules"] === "Make it blue\nNo red.", "the form has the shop's own style, rules and wish");
ok(c1.files[0].name === "Product_photo" && c1.save_to.startsWith(sa), "the photo and the saving place belong to the shop");
await fn("lami_step", r1.job_id, "drawing");
ok((await q(`select step from public.lami_jobs where id = $1`, [r1.job_id]))[0].step === "drawing", "the step is saved");
const busy = await start(a, { kind: "redo", post_id: r1.post_id });
ok(busy.ok && !busy.new && busy.job_id === r1.job_id, "no second order while the first is running");

console.log("Result");
await finish(r1.job_id, { ok: true, path: `${sa}/p/1.jpg`, good: true, headline: "H", caption: "C", tries: 1, credits: 6, cost_lkr: 10, memory: { way: "x", shot: "y", headline: "H" } });
const post = (await q(`select * from public.lami_posts where id = $1`, [r1.post_id]))[0];
ok(post.status === "ready" && post.picture_path.endsWith("1.jpg") && post.caption === "C" && post.sure, "the post is ready with picture and caption");
ok((await fn("lami_left", sa)).posts.left === 29, "29 posts left");
await finish(r1.job_id, { ok: false, problem: "late" });
ok((await q(`select status from public.lami_posts where id = $1`, [r1.post_id]))[0].status === "ready", "a finished order can't be changed later");
const redo = await start(a, { kind: "redo", post_id: r1.post_id, change: "Fewer things" });
const cr = await fn("lami_claim", redo.job_id);
ok(cr.memory.length === 1 && cr.form["Your own rules"].startsWith("Fewer things"), "a redo knows the last idea and what to change");
await finish(redo.job_id, { ok: false, problem: "kie is busy" });
const kept = (await q(`select * from public.lami_posts where id = $1`, [r1.post_id]))[0];
ok(kept.status === "ready" && kept.picture_path.endsWith("1.jpg"), "a failed redo keeps the old picture");
ok((await fn("lami_left", sa)).redos.left === 10, "a failed redo is not counted");

console.log("Setup answers and designs (0075)");
await q(`insert into public.lami_profiles (shop_id, kind, answers, designs) values ($1, 'food', '{"hours":"Every day"}', '["Food night"]'), ($2, 'classes', '{}', '[]')`, [sa, sb]);
const dj = await start(a, { kind: "post", product_id: pa, style: "Food night", more: { kind: "Food", details: [["Open", "Every day"]] } });
const dc = await fn("lami_claim", dj.job_id);
ok(dc.form["Design style"] === "Food night" && dc.form.More.details[0][1] === "Every day" && dc.form.Price === "1,250", "n8n gets the design and what the shop told us");
const od = await start(a, { kind: "post", product_id: pa, more: "text" });
ok(JSON.stringify((await fn("lami_claim", od.job_id)).form.More) === "{}", "an order without details still works");
for (const x of [dj, od]) await finish(x.job_id, { ok: false, problem: "test" });
for (const [what, sql] of [["a third design", `update public.lami_profiles set designs = '["a","b","c"]'`], ["an unknown kind", `update public.lami_profiles set kind = 'casino'`], ["answers that are too long", `update public.lami_profiles set answers = jsonb_build_object('x', (select string_agg(md5(i::text), '') from generate_series(1, 900) i))`]]) {
  let stopped = false; try { await q(sql); } catch { stopped = true; } ok(stopped, `the database refuses ${what}`);
}

console.log("Two shops");
const pr = (await as("authenticated", a, `select shop_id from public.lami_profiles`)).rows;
ok(pr.length === 1 && pr[0].shop_id === sa, "a shop reads only its own setup answers");
const mine = async (u, t) => (await as("authenticated", u, `select * from public.${t}`)).rows;
ok((await mine(a, "lami_shops")).length === 1 && (await mine(a, "lami_shops"))[0].id === sa, "shop A sees only shop A");
ok((await mine(b, "lami_posts")).length === 0 && (await mine(b, "lami_jobs")).length === 0, "shop B sees none of A's posts or orders");
ok((await mine(b, "lami_products")).every((x) => x.shop_id === sb), "shop B sees only its own products");
ok((await mine(stranger, "lami_shops")).length === 0 && (await mine(stranger, "lami_access")).length === 0, "a stranger sees nothing");
ok(!(await start(b, { kind: "redo", post_id: r1.post_id })).ok, "B can't redo A's post");
ok(!(await start(b, { kind: "post", product_id: pa })).ok, "B can't use A's product");
ok((await start(stranger, { kind: "post", product_id: pa })).reason === "no_shop", "a stranger can't order");
for (const t of ["lami_shops", "lami_products", "lami_posts", "lami_jobs"]) await expectError(() => as("authenticated", a, `delete from public.${t}`), `nobody writes to ${t} from the browser`, /permission denied/);
await expectError(() => as("authenticated", a, `update public.lami_shops set limit_posts = 999`), "a shop can't raise its own limit", /permission denied/);
await expectError(() => as("authenticated", a, `select * from public.lami_settings`), "the n8n address is hidden", /permission denied/);
await expectError(() => as("authenticated", a, `select public.lami_finish($1, '{}')`, [r1.job_id]), "a shop can't finish its own order", /permission denied/);
await expectError(() => as("anon", null, `select * from public.lami_posts`), "signed-out visitors see nothing", /permission denied/);
await q(`delete from public.lami_access where user_id = $1`, [b]);
ok((await mine(b, "lami_shops")).length === 0, "taken off the list: no access at once");
await q(`insert into public.lami_access (user_id) values ($1)`, [b]);

console.log("Monthly limits");
await q(`update public.lami_shops set limit_posts = 2, limit_videos = 1 where id = $1`, [sb]);
const done = async (o) => { const r = await start(b, o); if (r.new) { await fn("lami_claim", r.job_id); await finish(r.job_id, { ok: true, path: "x.jpg", good: true }); } return r; };
const p1 = await done({ kind: "post", product_id: pb, size: "Story or Reel cover (9:16)" });
await done({ kind: "post", product_id: pb });
ok((await done({ kind: "post", product_id: pb })).reason === "limit_post", "the third post is refused at a limit of 2");
ok((await done({ kind: "video", post_id: p1.post_id })).ok, "the first video is fine");
ok((await done({ kind: "video", post_id: p1.post_id })).reason === "limit_video", "the second video is refused at a limit of 1");
ok((await fn("lami_left", sa)).posts.left === 29, "B's posts don't use A's limit");
await q(`update public.lami_jobs set created_at = created_at - interval '32 days' where shop_id = $1`, [sb]);
ok((await fn("lami_left", sb)).posts.left === 2, "a new month starts fresh");
const flat = await done({ kind: "post", product_id: pb });
ok((await start(b, { kind: "video", post_id: flat.post_id })).reason === "not_tall", "a video needs a tall picture");

console.log("Lost orders");
const lost = await start(a, { kind: "post", product_id: pa });
await q(`update public.lami_jobs set created_at = now() - interval '4 minutes' where id = $1`, [lost.job_id]);
await fn("lami_sweep", sa);
ok((await q(`select status from public.lami_posts where id = $1`, [lost.post_id]))[0].status === "failed", "an order n8n never took becomes failed");
ok(!(await fn("lami_claim", lost.job_id)).ok, "and it can't be made afterwards");
const again = await start(a, { kind: "redo", post_id: lost.post_id });
ok(again.ok && (await q(`select kind from public.lami_jobs where id = $1`, [again.job_id]))[0].kind === "post", "trying again counts as the post, not as a redo");
for (let i = 0; i < 8; i++) { const r = await start(a, { kind: "post", product_id: pa }); if (r.new) await finish(r.job_id, { ok: false, problem: "x" }); }
ok((await start(a, { kind: "post", product_id: pa })).reason === "too_many_failed", "failed orders can't go on for ever");
console.log("Inbox (0074)");
const receive = (shopId, m) => fn("lami_receive", shopId, JSON.stringify(m));
const m1 = await receive(sa, { channel: "whatsapp", person: "94770000001", name: "Test Customer", text: "Price?", external_id: "wamid.1" });
const m2 = await receive(sa, { channel: "whatsapp", person: "94770000001", text: "Price?", external_id: "wamid.1" });
ok(m1.new && !m2.new && m1.chat === m2.chat, "the same message twice is saved once");
await receive(sa, { channel: "whatsapp", person: "94770000001", text: "Hello?", external_id: "wamid.2" });
const chat1 = (await q(`select * from public.lami_chats where id = $1`, [m1.chat]))[0];
ok(chat1.unread === 2 && chat1.last_text === "Hello?" && chat1.window_until > new Date(), "one chat, two unread, 24 hours to answer");
const sameNumber = await receive(sb, { channel: "whatsapp", person: "94770000001", text: "Hi", external_id: "wamid.1" });
ok(sameNumber.new && sameNumber.chat !== m1.chat, "the same customer at another shop is another chat");
ok((await fn("lami_take_chat", m1.chat)) === true && (await fn("lami_take_chat", m1.chat)) === false, "only one answer is written at a time");
const prac = await receive(sa, { channel: "instagram", person: "practice", text: "Hi", practice: true });
ok((await fn("lami_waiting", sa)).inbox === 1 && (await fn("lami_numbers", sa, 30)).messages === 2, "a practice chat is never counted, not in the badge and not in the numbers");
const o1 = await fn("lami_order", sa, JSON.stringify({ chat_id: m1.chat, product_id: pa, qty: 2, name: "Test", phone: "0770000001", address: "Test road" }));
const o2 = await fn("lami_order", sa, JSON.stringify({ product_id: pa }));
const o3 = await fn("lami_order", sb, JSON.stringify({ product_id: pa, chat_id: m1.chat, name: "Thief" }));
ok(o1.number === 1001 && o2.number === 1002 && o3.number === 1001, "every shop counts its own orders");
const stolen = (await q(`select * from public.lami_orders where id = $1`, [o3.id]))[0];
ok(!stolen.product_id && !stolen.chat_id, "an order never points at another shop's product or chat");
ok((await q(`select phone, address from public.lami_people p join public.lami_chats c on c.person_id = p.id where c.id = $1`, [m1.chat]))[0].address === "Test road", "the customer's address is remembered");
ok((await fn("lami_answers_left", sa)) === 500, "500 answers a month");
await q(`insert into public.lami_thoughts (shop_id, what, ok) values ($1, 'reply', true), ($1, 'reply', false)`, [sa]);
ok((await fn("lami_answers_left", sa)) === 499, "a failed answer is free");
const NEW = ["lami_brains", "lami_faqs", "lami_media", "lami_campaigns", "lami_slots", "lami_people", "lami_chats", "lami_messages", "lami_comments", "lami_orders", "lami_talks", "lami_sends", "lami_events", "lami_thoughts"];
await q(`insert into public.lami_brains (shop_id) values ($1), ($2)`, [sa, sb]);
await q(`insert into public.lami_slots (shop_id, day, title) values ($1, '2027-01-01', 'A'), ($2, '2027-01-01', 'B')`, [sa, sb]);
let mixed = 0;
for (const t of NEW) if ((await mine(a, t)).some((x) => x.shop_id !== sa)) mixed++;
ok(mixed === 0 && (await mine(a, "lami_messages")).length === 3 && (await mine(a, "lami_brains")).length === 1, "shop A sees only its own chats, orders and settings");
for (const t of ["lami_brains", "lami_messages", "lami_orders", "lami_slots"]) await expectError(() => as("authenticated", a, `delete from public.${t}`), `nobody writes to ${t} from the browser`, /permission denied/);
const secret = (await q(`select vault.create_secret('page-token', 'lami-test') as id`))[0].id;
const ch = (await q(`insert into public.lami_channels (shop_id, kind, external_id, name, token_secret) values ($1, 'facebook', '111', 'Page', $2) returning id`, [sa, secret]))[0].id;
await expectError(() => as("authenticated", a, `select token_secret from public.lami_channels`), "where a Page's key is kept is hidden", /permission denied/);
ok((await as("authenticated", a, `select id, name from public.lami_channels`)).rows.length === 1 && (await as("authenticated", b, `select id from public.lami_channels`)).rows.length === 0, "a shop sees its own connection only");
ok((await fn("lami_channel_token", ch)) === "page-token", "the server can read the key");
await expectError(() => as("authenticated", a, `select public.lami_channel_token($1)`, [ch]), "a browser can't read the key", /permission denied/);
await expectError(() => q(`insert into public.lami_channels (shop_id, kind, external_id) values ($1, 'facebook', '111')`, [sb]), "one Page belongs to one shop", /duplicate key/);
ok((await q(`select value from public.lami_settings where key = 'live_sending'`))[0].value.on === false, "sending to Meta starts switched off");
summary();
