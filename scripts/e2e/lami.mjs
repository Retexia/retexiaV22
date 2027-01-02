/**
 * Lami, tested like a person uses it: practice Supabase + practice n8n + a real browser, at phone and
 * computer size. Nothing touches the live project, n8n or any credits.
 *
 *   PLAY=1 node scripts/e2e/lami.mjs        → no test: stays open with a practice shop, http://lami.localhost:5679/enter
 *   node scripts/e2e/lami.mjs [folder for screenshots]      (PICTURE / VIDEO = our own finished post for the practice n8n)
 */
import { spawn } from "node:child_process";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { brain, busyWeek, connect, META_SECRET, metaSender, pretendGraph, WORD } from "./lami-practice.mjs";

const ROOT = resolve(import.meta.dirname, "../..");
const need = createRequire(join(ROOT, "apps/panels/package.json"));
const needRoot = createRequire(join(ROOT, "e2e/env.ts"));
const { chromium } = needRoot("@playwright/test");
const { createServerClient } = createRequire(join(ROOT, "packages/supabase/package.json"))("@supabase/ssr");
const { createClient } = need("@supabase/supabase-js");
const sharp = need("sharp");

const SHOTS = resolve(process.argv[2] ?? join(tmpdir(), "lami-shots"));
mkdirSync(SHOTS, { recursive: true });
const DB = "http://localhost:54321", PORT = 3105, APP = `http://lami.localhost:${PORT}`, N8N = 5679;
const SECRET = "e2e-only-jwt-secret-e2e-only-jwt-secret"; // the practice server's test secret, never used elsewhere
const b = (s) => Buffer.from(s).toString("base64url");
const sign = (p) => { const h = b('{"alg":"HS256","typ":"JWT"}'), c = b(JSON.stringify(p)); return `${h}.${c}.${createHmac("sha256", SECRET).update(`${h}.${c}`).digest("base64url")}`; };
const key = (role) => sign({ role, iss: "supabase-e2e", iat: 1700000000, exp: 2000000000 });
const env = { ...process.env, NODE_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: DB, NEXT_PUBLIC_SUPABASE_ANON_KEY: key("anon"), SUPABASE_SERVICE_ROLE_KEY: key("service_role"), NEXT_PUBLIC_SITE_URL: "http://localhost:3100", NEXT_PUBLIC_WEB_URL: "http://localhost:3100", NEXT_PUBLIC_ADMIN_URL: "http://localhost:3101", NEXT_PUBLIC_COOKIE_DOMAIN: "", META_APP_SECRET: META_SECRET, LAMI_WEBHOOK_WORD: WORD, LAMI_GRAPH_URL: "http://127.0.0.1:5680", POST_CRON_KEY: "e2e-only-cron-secret" };
delete env.VERCEL;
const meta = await pretendGraph(5680);

const kids = [];
const stop = () => kids.forEach((k) => k.kill("SIGTERM"));
process.on("exit", stop);
const run = (cmd, args, opts) => { const k = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opts }); let out = ""; k.stdout.on("data", (d) => (out += d)); k.stderr.on("data", (d) => (out += d)); kids.push(k); k.log = () => out; return k; };
const until = async (what, f, ms = 60_000) => { const end = Date.now() + ms; for (;;) { try { const v = await f(); if (v) return v; } catch {} if (Date.now() > end) throw new Error(`timeout: ${what}`); await new Promise((r) => setTimeout(r, 150)); } };
const sql = async (q, params = []) => { const r = await fetch(`${DB}/__test/sql`, { method: "POST", body: JSON.stringify({ sql: q, params }) }); const j = await r.json(); if (!r.ok) throw new Error(`${j.error}\n${q}`); return j; };

let good = 0; const bad = [];
const check = (name, ok, more = "") => { if (ok) good++; else bad.push(name); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok || !more ? "" : ` (${more})`}`); };

/* ------------------------------------------------------------------ start --- */
if (process.env.BUILD !== "0") {
  const k = run("npx", ["next", "build"], { cwd: join(ROOT, "apps/panels"), env });
  const code = await new Promise((r) => k.on("exit", r));
  if (code) { console.log(k.log().slice(-3000)); process.exit(1); }
}
const db = run("node", ["scripts/e2e/mock-supabase.mjs"], { cwd: ROOT });
const app = run("npx", ["next", "start", "-p", String(PORT), "-H", "localhost"], { cwd: join(ROOT, "apps/panels"), env });
await until("practice database", async () => (await fetch(`${DB}/auth/v1/settings`)).ok, 90_000).catch((e) => { console.log(db.log().slice(-2000)); throw e; });
await until("app", async () => (await fetch(`http://localhost:${PORT}/robots.txt`)).ok).catch((e) => { console.log(app.log().slice(-2000)); throw e; });

/* ---------------------------------------------------------- practice n8n --- */
const root = createClient(DB, key("service_role"), { auth: { persistSession: false } });
const OURS = process.env.PICTURE && existsSync(process.env.PICTURE) ? readFileSync(process.env.PICTURE) : await sharp({ create: { width: 900, height: 1600, channels: 3, background: "#ffb347" } }).jpeg().toBuffer();
const FILM = process.env.VIDEO && existsSync(process.env.VIDEO) ? readFileSync(process.env.VIDEO) : Buffer.from("no video");
const plan = { next: "ok", step: 900, seen: [], hold: null };
const LONG_CAPTION = "ඔයා කියන එකම කියවනවා! 😂\nමේ නටන කැක්ටස් එක ඔයාගේ කටහඬ පටිගත කරලා ආයෙත් කියනවා. පොඩි අයට විතරක් නෙවෙයි, ගෙදර හැමෝටම හිනා වෙන්න පුළුවන් සෙල්ලම් බඩුවක්.\n\nමිල: රු. 1,700\nඇණවුම් කරන්න: 077 057 0109\n\n#නටනකැක්ටස් #සෙල්ලම්බඩු #ශ්‍රීලංකාවේහොඳමතෑග්ග";
let entry = null;
const hook = createServer(async (req, res) => {
  if (req.method === "GET") { // practice mode: sign in as the practice shop (cookies don't care about the port)
    if (!entry || !String(req.headers.host).startsWith("lami.localhost")) return void res.writeHead(404).end();
    const who = /\?new$/.test(req.url) ? ben : entry; // /enter?new = somebody without a shop yet (the setup pages)
    return void res.writeHead(302, { "set-cookie": who.cookies.map((c) => `${c.name}=${c.value}; Path=/; SameSite=Lax`), location: `${APP}/` }).end();
  }
  let body = ""; for await (const c of req) body += c;
  if (req.url === "/think") { await new Promise((r) => setTimeout(r, plan.slow ?? 250)); plan.asked = JSON.parse(body); res.writeHead(200, { "content-type": "application/json" }); return void res.end(JSON.stringify(brain(plan.asked, plan))); }
  const { job } = JSON.parse(body || "{}");
  const [whose] = await sql("select s.owner_id from public.lami_jobs j join public.lami_shops s on s.id = j.shop_id where j.id = $1", [job]);
  const calm = whose?.owner_id !== ann.id; // the tricks below (fail, hold, slow) are only for Ann's shop
  const how = calm ? "ok" : plan.next; if (!calm) { plan.next = "ok"; plan.seen.push(job); }
  if (how === "down") { res.writeHead(500).end(); return; }
  res.end("ok");
  const { data: claimed } = await root.rpc("lami_claim", { p_job: job });
  if (!claimed) return;
  const [j] = await sql("select j.kind, j.shop_id, j.post_id, p.size from public.lami_jobs j join public.lami_posts p on p.id = j.post_id where j.id = $1", [job]);
  const wait = () => new Promise((r) => setTimeout(r, calm ? 150 : plan.step));
  for (const s of ["thinking", "drawing", "checking"]) { await root.rpc("lami_step", { p_job: job, p_step: s }); if (!calm && plan.hold === s) await until("hold", () => plan.hold !== s, 60_000); await wait(); if (how === "fail" && s === "drawing") { await root.rpc("lami_finish", { p_job: job, p_result: { ok: false, problem: "Google is busy right now. Try again in a minute." } }); return; } }
  const video = j.kind === "video";
  const path = `${j.shop_id}/${j.post_id}/${randomUUID()}.${video ? "mp4" : "jpg"}`;
  const ratio = j.size.includes("9:16") ? [900, 1600] : j.size.includes("1:1") ? [1200, 1200] : [1200, 1500];
  const bytes = video ? FILM : await sharp(OURS).resize(ratio[0], ratio[1], { fit: "cover", position: "top" }).jpeg().toBuffer();
  const up = await root.storage.from("lami-files").upload(path, bytes, { contentType: video ? "video/mp4" : "image/jpeg" });
  if (up.error) console.log("upload:", up.error.message);
  await root.rpc("lami_finish", { p_job: job, p_result: { ok: true, path, good: how !== "unsure", wrong: how === "unsure" ? ["පටිගත", "ශ්‍රී"] : [], why: how === "unsure" ? ["words", "invented"] : [], headline: "ඔයා කියන එකම කියවනවා!", caption: LONG_CAPTION, tries: 1, credits: 6, cost_lkr: 10, notes: [], memory: { headline: "x" }, ...(video ? {} : { look: { world: "paper", scene: "A kitchen made of paper", colours: ["#d62828", "#220000", "#ffffff"], letters: "round", tone: "vivid", idea: "secret" } }) } });
});
await new Promise((r) => hook.listen(N8N, "127.0.0.1", r));

/* ---------------------------------------------------------------- people --- */
const PASS = "e2e-Password-2026";
const person = async (email, name, listed) => {
  const [u] = await sql("insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3) returning id", [email, createHash("sha256").update(`salt:${PASS}`).digest("hex"), JSON.stringify({ full_name: name })]);
  if (listed) await sql("insert into public.lami_access (user_id, note) values ($1, 'test shop')", [u.id]);
  const jar = new Map();
  const client = createServerClient(DB, key("anon"), { cookieOptions: { name: "sb-retexia-auth", path: "/" }, cookies: { getAll: () => [...jar].map(([n, value]) => ({ name: n, value })), setAll: (l) => l.forEach((c) => jar.set(c.name, c.value)) } });
  const { error } = await client.auth.signInWithPassword({ email, password: PASS });
  if (error) throw error;
  await new Promise((r) => setTimeout(r, 50));
  return { id: u.id, client, cookies: [...jar].map(([n, value]) => ({ name: n, value, url: APP })) };
};
await sql("insert into public.lami_settings (key, value) values ('webhooks', $1) on conflict (key) do update set value = excluded.value", [JSON.stringify({ post: `http://127.0.0.1:${N8N}/post`, video: `http://127.0.0.1:${N8N}/video`, think: `http://127.0.0.1:${N8N}/think` })]);
const dina = await person("dina@lami.test", "Dina", true);
const [ann, ben, cara, guest] = [await person("ann@lami.test", "Ann", true), await person("ben@lami.test", "Ben", true), await person("cara@lami.test", "Cara", true), await person("guest@lami.test", "Guest", false)];

if (process.env.PLAY) {
  // A practice shop with our own finished posts (POSTS = a folder with the pictures Lami really made).
  plan.step = 5000;
  const [shop] = await sql("insert into public.lami_shops (owner_id, name, about, phone, style, ready) values ($1, 'Feeder', 'Gifts, kitchen things and toys', '077 057 0109', 'Let Lami choose', true) returning id", [ann.id]);
  for (const x of JSON.parse(readFileSync(process.env.PLAY_FILE, "utf8"))) {
    const id = randomUUID(), post = randomUUID();
    const put = async (path, file, type) => { const { error } = await root.storage.from("lami-files").upload(path, readFileSync(file), { contentType: type }); if (error) throw error; return path; };
    await sql("insert into public.lami_products (id, shop_id, name, price, facts, photo_path) values ($1, $2, $3, $4, $5, $6)", [id, shop.id, x.name, x.price, x.facts ?? "", await put(`${shop.id}/products/${id}.jpg`, x.photo, "image/jpeg")]);
    if (!x.picture) continue;
    const picture = await put(`${shop.id}/${post}/${randomUUID()}.jpg`, x.picture, "image/jpeg"), video = x.video ? await put(`${shop.id}/${post}/${randomUUID()}.mp4`, x.video, "video/mp4") : null;
    await sql("insert into public.lami_posts (id, shop_id, product_id, product_name, status, size, style, picture_path, headline, caption, sure, video_path, video_sure, day, approved_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $13, $11, true, $12, case when $5 = 'approved' then now() end)", [post, shop.id, id, x.name, x.day ? "approved" : "ready", x.size, x.style, picture, x.headline ?? "", x.caption ?? "", video, x.day ?? null, x.sure ?? true]);
    await sql("insert into public.lami_jobs (shop_id, post_id, kind, click, step, request, finished_at) values ($1, $2, 'post', gen_random_uuid(), 'done', $3, now())", [shop.id, post, JSON.stringify({ wish: "", style: x.style, mood: "Casual and funny", language: "Sinhala", headline: "", buyers: "", size: x.size })]);
    if (x.sample) await sql("insert into public.lami_settings (key, value) values ('samples', $1) on conflict (key) do update set value = lami_settings.value || excluded.value", [JSON.stringify({ [x.style]: picture })]);
  }
  entry = ann;
  await busyWeek(sql, `http://localhost:${PORT}`, shop.id);
  console.log(`Practice Lami is open: http://lami.localhost:${N8N}/enter`);
  process.on("SIGTERM", () => process.exit(0)); process.on("SIGINT", () => process.exit(0));
  await new Promise(() => {});
}

const browser = await chromium.launch({ channel: "chromium" });
const PHONE = { viewport: { width: Number(process.env.WIDTH ?? 390), height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, DESK = { viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1 };
const errors = [], OURS_ONLY = ".lami, dialog[open], [role=dialog]";
const open = async (who, size) => {
  const c = await browser.newContext({ ...size, permissions: ["clipboard-read", "clipboard-write"] });
  if (who) await c.addCookies(who.cookies);
  const p = await c.newPage();
  p.setDefaultTimeout(15_000);
  // Only Lami's own page and its windows: Next.js repeats every title in a hidden "route announcer" for screen readers.
  p.getByText = (...a) => p.locator(OURS_ONLY).getByText(...a).filter({ visible: true });
  p.getByRole = (...a) => p.locator(OURS_ONLY).getByRole(...a);
  p.on("console", (m) => { if (m.type() === "error" && !/404|Failed to load resource/.test(m.text())) errors.push(`${p.url()} ${m.text().slice(0, 300)}`); });
  p.on("response", async (r) => { if (r.url().includes("/media/") && r.status() >= 400) console.log("   media", r.status(), r.url().replace(APP, "")); });
  p.on("pageerror", (e) => errors.push(`${p.url()} ${String(e).slice(0, 300)}`));
  return p;
};
const wide = [];
/** No sideways scrolling, nothing wider than the screen, no tiny touch targets; and a screenshot. */
const look = async (p, name, full = true) => {
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(450);
  const r = await p.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const out = [...document.querySelectorAll(".lami *")].filter((e) => { if (e.closest("[class*=toaster]")) return false; const b = e.getBoundingClientRect(); if (!b.width || b.right <= w + 1) return false; for (let x = e.parentElement; x; x = x.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(x).overflowX)) return false; return true; }).slice(0, 3).map((e) => `${e.tagName}.${String(e.className?.baseVal ?? e.className).slice(0, 40)}`);
    const small = [...document.querySelectorAll(".lami button, .lami a, .lami input:not(.l-hide):not([type=range], [type=radio], [type=checkbox]), .lami textarea")].filter((e) => { const b = e.getBoundingClientRect(); return w < 700 && !e.classList.contains("sr-only") && b.width > 1 && b.height && b.height < 24 && getComputedStyle(e).display !== "inline"; }).slice(0, 3).map((e) => `${e.tagName} "${(e.textContent || "").trim().slice(0, 20)}" ${Math.round(e.getBoundingClientRect().height)}px`);
    const cut = [...document.querySelectorAll(".lami button, .lami h1, .lami h2, .lami .l-chip, .lami .l-main")].filter((e) => e.scrollWidth > e.clientWidth + 2 && e.clientWidth && getComputedStyle(e).display !== "inline").slice(0, 3).map((e) => `${e.tagName} "${(e.textContent || "").trim().slice(0, 24)}"`);
    return { side: document.documentElement.scrollWidth - w, out, small, cut };
  });
  if (r.side > 1 || r.out.length || r.small.length || r.cut.length) wide.push(`${name}: ${JSON.stringify(r)}`);
  await p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: full });
  await p.evaluate(() => scrollTo(0, 0));
  mkdirSync(join(SHOTS, "view"), { recursive: true });
  await p.screenshot({ path: join(SHOTS, "view", `${name}.png`) });
};
const cactus = await sharp(OURS).resize(1400, 1400, { fit: "cover" }).jpeg().toBuffer();
const photo = (name = "photo.jpg", buffer = cactus, mimeType = "image/jpeg") => ({ name, mimeType, buffer });
const go = (p, path) => p.goto(APP + path, { waitUntil: "load" });
const press = (p, name) => p.getByRole("button", { name, exact: true }).click();
const ready = (p) => p.getByRole("button", { name: /^(Approve|හා, හොඳයි)$/ }).waitFor({ timeout: 40_000 });

const pick = async (p, name) => p.getByRole("radio", { name, exact: true }).check({ force: true });
const step = (p, n) => p.waitForURL((u) => u.searchParams.get("step") === String(n));
let post = "", annProduct = null;
/** One shop's story. A problem in one story never hides the others. */
const story = (name, f) => f().catch((e) => { bad.push(`${name} stopped: ${String(e).split("\n")[0]}`); console.log(name, e); });
const win = (p) => p.locator("dialog[open], [role=dialog]").last();
const working = /Thinking of ideas|Got it|Drawing it|Reading every/;

/* ---------------------------------------------------------- visitors --- */
const door = async () => {
  let p = await open(null, PHONE);
  await go(p, "/");
  check("a visitor sees what Lami does, and no shop", (await p.getByRole("heading", { level: 1 }).innerText()).includes("done by Lami"));
  check("the page says it is free for now and what waits for Meta", await p.getByText(/Free for now, no card needed.*after Meta's approval/).first().isVisible());
  check("a new visitor can make an account and comes back to Lami", (await p.getByRole("link", { name: "Start free" }).first().getAttribute("href")).endsWith("/signup?next=https%3A%2F%2Flami.retexia.com"));
  check("the page says where the photos go", await p.getByText(/kie\.ai and OpenAI/).isVisible());
  await look(p, "phone-01-hello");
  await p.getByRole("button", { name: /සිංහල/ }).click();
  await p.getByRole("heading", { level: 1, name: /ලාමි/ }).waitFor();
  check("the first page speaks Sinhala after one tap", true);
  await look(p, "phone-01-hello-si");
  const as = { redirect: "manual", headers: { "x-forwarded-host": `lami.localhost:${PORT}` } }, closed = [];
  for (const x of ["/new", "/inbox", "/orders", "/orders/export", "/customers", "/customers/export", "/brain", "/reports", "/activity", "/media/logo/me", "/media/photo/me"]) { const r = await fetch(`http://localhost:${PORT}${x}`, as); if (r.status === 200) closed.push(`${x} ${r.status}`); }
  check("every inside page and file is closed for visitors", closed.length === 0, closed.join(", "));
  p = await open(guest, PHONE); await go(p, "/"); await p.waitForURL(/\/welcome/);
  check("anybody with a Retexia account starts at once, without an invite", await p.getByLabel("Shop name").isVisible());
  await sql("update public.lami_access set blocked = true where user_id = $1", [guest.id]); await go(p, "/inbox");
  check("a blocked person is stopped and sees which account it is", p.url().endsWith("/closed") && await p.getByText("guest@lami.test").isVisible(), p.url());
  await look(p, "phone-02-closed");
  p = await open(null, DESK); await go(p, "/"); await look(p, "desk-01-hello");
};

/* ------------------------------------------ Ann: setup, posts, videos --- */
const annStory = async () => {
  let p = await open(ann, PHONE); const d = await open(ann, DESK);
  await go(p, "/"); await p.waitForURL(/\/welcome/); check("a new shop starts at the setup", true);
  await look(p, "phone-03-setup-shop");
  await p.getByLabel("Shop name").fill("Gift Garden"); await p.getByLabel("Phone number for orders").fill("077 123 4567"); await press(p, "Next"); await step(p, 2);
  check("no kind chosen: Next stays off", await p.getByRole("button", { name: "Next", exact: true }).isDisabled());
  await go(p, "/welcome?step=7"); check("nobody can jump over the questions", await p.getByText("What kind of business is it?").isVisible());
  await pick(p, "Product shop"); await look(p, "phone-04-setup-kind"); await press(p, "Next"); await step(p, 3);
  await pick(p, "More orders"); await p.locator(".l-chip", { hasText: "Parents of school children" }).click(); await p.getByLabel("Tell me about it in your own words").fill("Funny gifts and toys"); await look(p, "phone-04-setup-goal"); await press(p, "Next"); await step(p, 4);
  await p.getByLabel("What are you famous for?").fill("Toys that make people laugh"); await p.locator(".l-chip", { hasText: "All over Sri Lanka" }).click(); await p.getByLabel("Delivery price (Rs)").fill("450"); await look(p, "phone-04-setup-details"); await press(p, "Next"); await step(p, 5);
  await p.locator("input[type=file]").setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") });
  check("a wrong file gets a friendly message", await p.getByText("Please choose a JPG, PNG or WebP photo.").isVisible());
  await p.locator("input[type=file]").setInputFiles(photo("logo.png", await sharp({ create: { width: 500, height: 300, channels: 4, background: "#005de0" } }).png().toBuffer(), "image/png"));
  await p.getByText("Choose another").waitFor();
  check("the logo is saved and shown", await p.locator("img[src*='/media/logo/']").evaluate((i) => i.decode().then(() => i.naturalWidth > 0)));
  check("Lami takes the shop's colour from the logo", (await p.getByRole("button", { name: "Colour #005de0" }).getAttribute("aria-pressed")) === "true"); await look(p, "phone-04-setup-logo");
  await press(p, "Next"); await step(p, 6);
  await p.getByLabel("Product name").fill("Dancing cactus toy"); await press(p, "Save product");
  check("no photo: Lami asks for it", await p.getByText("Please add a photo first.").isVisible());
  await p.getByLabel("Price (Rs)").fill("1,700"); await p.getByLabel("True facts").fill("Sings, dances and repeats your voice"); await p.locator("input[type=file]").setInputFiles(photo());
  await look(p, "phone-05-setup-product");
  await press(p, "Save product"); await step(p, 7);
  await look(p, "phone-06-setup-designs"); await press(p, "Let Lami choose for me"); await step(p, 8); await look(p, "phone-06-setup-summary"); await go(d, "/welcome"); await look(d, "desk-06-setup-summary"); await go(d, "/welcome?step=4"); await look(d, "desk-06-setup-details"); await go(d, "/welcome?step=7"); await look(d, "desk-06-setup-designs");
  await press(p, "Look around first"); await p.waitForURL((u) => u.pathname === "/"); await p.getByRole("heading", { name: "Hi Gift Garden!" }).waitFor();
  check("setup ends on Home", true);
  const cards = p.getByRole("region", { name: "Ideas ready to make" }).getByRole("link");
  check("a new shop sees 4 ideas with its own product at once", await p.getByRole("heading", { name: "Make your first post" }).isVisible() && (await cards.count()) === 4 && (await p.locator("a[href^='/new?product='] img[src*='/media/product/']").count()) === 4);
  await cards.nth(2).click(); await p.waitForURL(/\/new\?product=.*design=/); const wanted = new URL(p.url()).searchParams.get("design"), names = { burst: "Bright burst", wave: "Colour wave", future: "Big opportunity", home: "Family brand", frame: "Photo frame" };
  check("an idea opens New post with its product and design chosen", await p.getByRole("radio", { name: names[wanted] }).isChecked() && await p.getByRole("radio", { name: /Dancing cactus toy/ }).isChecked(), wanted);
  await p.goBack(); await p.getByRole("heading", { name: "Hi Gift Garden!" }).waitFor();
  await look(p, "phone-07-home-empty"); await go(d, "/"); await look(d, "desk-07-home-empty"); await go(d, "/calendar"); await look(d, "desk-08-playlist-empty"); await go(p, "/inbox"); await look(p, "phone-08-inbox-empty");

  // a new post
  await go(p, "/new");
  check("a new look every time is chosen at first", await p.getByRole("radio", { name: "New look every time" }).isChecked()); await press(p, "Or use a simple look"); await pick(p, "Bright and funny");
  await press(p, "Something really funny");
  check("an idea button fills the box", /really funny/.test(await p.getByLabel("Say what you want, in your own words").inputValue()));
  await p.getByLabel("Say what you want, in your own words").fill("Show it on a study table. Make it funny!");
  await p.getByRole("radio", { name: "Story / Reel" }).click();
  await look(p, "phone-09-new"); await go(d, "/new"); await look(d, "desk-09-new");
  plan.hold = "thinking";
  const seen = plan.seen.length;
  await p.getByRole("button", { name: "Make my post" }).dblclick(); await p.waitForURL(/\/posts\//); post = p.url().split("/posts/")[1];
  await p.getByText("Thinking of ideas").waitFor(); await p.waitForTimeout(600);
  const [first] = await sql("select count(*)::int n, max(j.request->>'size') size, max(j.request->>'style') style from public.lami_jobs j join public.lami_shops s on s.id = j.shop_id where s.owner_id = $1", [ann.id]);
  check("a double click makes one order, sent once, with the chosen size", plan.seen.length === seen + 1 && first.n === 1 && first.size.includes("9:16") && first.style === "Bright and funny", JSON.stringify(first));
  check("while waiting: the product, and what Lami checks", await p.locator(".l-making img[src*='/media/product/']").isVisible() && await p.getByText("Every word, letter by letter").isVisible());
  await look(p, "phone-10-waiting-thinking");
  await go(p, "/"); await p.getByText("Lami is working").first().waitFor(); check("people can leave: Home shows the work", true); await look(p, "phone-11-home-working");
  await go(p, `/posts/${post}/move`); check("no video from a post that's still being made", p.url().endsWith(post), p.url());
  plan.hold = "drawing"; await p.getByText("Drawing it now").waitFor(); await look(p, "phone-12-waiting-drawing"); await go(d, `/posts/${post}`); await look(d, "desk-12-waiting");
  plan.hold = null; await ready(p);
  check("the picture appears by itself", await p.locator("img[src*='/media/post/']").first().evaluate((i) => i.decode().then(() => i.naturalWidth > 300)));
  await look(p, "phone-13-result"); await go(d, `/posts/${post}`); await ready(d); await look(d, "desk-13-result");
  const covered = await p.evaluate(() => { const b = [...document.querySelectorAll(".lami button")].find((x) => /Approve/.test(x.textContent)), r = b.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.bottom - 4); return !(at && (at === b || b.contains(at))); });
  check("on a phone the Approve button is never half covered", !covered);

  // the buttons under a post
  await press(p, "Copy caption"); await p.getByText("Copied").first().waitFor();
  check("Copy caption copies it", (await p.evaluate(() => navigator.clipboard.readText())).includes("කැක්ටස්"));
  const file = await Promise.all([p.waitForEvent("download"), p.getByRole("link", { name: "Download", exact: true }).click()]).then(([x]) => x);
  check("Download gives a JPG", file.suggestedFilename().endsWith(".jpg"), file.suggestedFilename());
  await press(p, "Edit"); await p.getByLabel("Caption").fill("My own words. Rs 1,700"); await press(p, "Save"); await until("caption saved", async () => (await sql("select caption c from public.lami_posts where id = $1", [post]))[0].c === "My own words. Rs 1,700"); check("the owner can change the caption", true);
  for (const [name, style] of [["More simple", "Clean and minimal"], ["More detailed", "Full and detailed"], ["New idea", null]]) {
    if (name === "New idea") plan.next = "unsure";
    await press(p, "Change it"); const w = win(p); await w.getByRole("radio", { name }).click(); await w.getByLabel("Tell me in your own words").fill("Make the price bigger");
    if (name === "More simple") await look(p, "phone-14-change-it", false);
    await w.getByRole("button", { name: "Make it again" }).dblclick().catch(() => {});
    await p.getByText(working).first().waitFor(); await ready(p);
    const [j] = await sql("select kind, request->>'style' style, request->>'wish' wish, request->>'change' change from public.lami_jobs where post_id = $1 order by created_at desc limit 1", [post]);
    check(`${name}: a new try that remembers the first wish and the new words`, j.kind === "redo" && (!style || j.style === style) && j.wish.includes("study table") && j.change.includes("price bigger"), JSON.stringify(j));
  }
  check("double clicks made 3 tries, not 6", (await sql("select count(*)::int n from public.lami_jobs where post_id = $1 and kind = 'redo'", [post]))[0].n === 3);
  check("the yellow note says why, with the words", await p.getByText("Please read it carefully before you say yes.").isVisible() && await p.getByText("පටිගත, ශ්‍රී").isVisible() && (await p.locator(".lami ul.list-disc li").count()) === 2, (await p.locator(".lami .bg-warning-soft").allInnerTexts()).join(" / "));
  await look(p, "phone-15-result-unsure");
  plan.next = "fail"; await press(p, "Change it"); await win(p).getByRole("button", { name: "Make it again" }).click(); await p.getByText("so I kept your old picture").waitFor({ timeout: 30_000 });
  check("a failed redo keeps the old picture and isn't counted", await p.getByText("7 redos left this month").isVisible()); await look(p, "phone-16-redo-failed");

  // video
  await p.getByRole("link", { name: "Make it move" }).click(); await p.getByText("How should it move?").waitFor(); await p.getByText("Crazy mix").click(); await p.getByText("Baila", { exact: true }).click();
  await look(p, "phone-17-move"); await go(d, `/posts/${post}/move`); await look(d, "desk-17-move");
  const still = await d.evaluate(() => [...document.querySelectorAll(".l-stage")].filter((x) => { const a = x.querySelector("b").getAnimations()[0]; return !a || a.playState !== "running" || !a.effect.getKeyframes().length; }).map((x) => x.className));
  check("all 11 move cards really move", still.length === 0 && (await d.locator(".l-stage").count()) === 11, still.join(", "));
  plan.hold = "drawing"; await p.getByRole("button", { name: "Make it move" }).dblclick(); await p.getByText("Making the video now").waitFor(); await look(p, "phone-18-waiting-video");
  plan.hold = null; await p.locator("video").waitFor({ timeout: 40_000 });
  const [vj] = await sql("select count(*)::int n, max(request->>'music') music, max(request->>'length') length, max(request->>'quality') quality from public.lami_jobs where kind = 'video' and post_id = $1", [post]);
  check("one video, with the chosen music, 5 seconds, test quality", vj.n === 1 && vj.music === "Baila style" && vj.length === "5 seconds" && vj.quality.startsWith("Test"), JSON.stringify(vj));
  if (process.env.VIDEO) check("the video plays", await p.locator("video").evaluate((v) => new Promise((r) => { v.muted = true; v.onplaying = () => r(true); v.onerror = () => r(false); setTimeout(() => r(false), 8000); v.play().catch(() => r(false)); })));
  await look(p, "phone-19-result-video"); await p.getByRole("radio", { name: "Picture" }).click(); check("switch between picture and video", await p.locator("img[src*='/media/post/']").first().isVisible());

  // approve and the playlist
  await press(p, "Approve"); await p.getByText("Great, it's in your calendar.").waitFor(); await look(p, "phone-20-approved");
  const next = await p.locator("input[type=date]").inputValue(), later = new Date(Date.parse(next) + 86400_000).toISOString().slice(0, 10);
  await p.locator("input[type=date]").fill(later);
  await until("new day saved", async () => { const [r] = await sql("select p.day::text d, s.day::text sd, s.status from public.lami_posts p left join public.lami_slots s on s.post_id = p.id where p.id = $1", [post]); return r.d === later && r.sd === later && r.status === "approved"; });
  check("approve puts it in the playlist, and the day can be changed", true);
  await go(p, `/calendar?from=${later}`); check("the post is on its day in the playlist", (await p.locator(`a[href='/posts/${post}']`).count()) >= 1); await look(p, "phone-21-playlist"); await go(d, `/calendar?view=month&from=${later.slice(0, 8)}01`); await look(d, "desk-21-month");
  await go(p, `/posts/${post}`); await press(p, "Take back my yes"); await ready(p); check("a yes can be taken back", true);

  for (const [size, how] of [["Post", "ok"], ["Square", "ok"], ["Post", "fail"]]) {
    await go(p, "/new"); await p.getByRole("radio", { name: size, exact: true }).click(); plan.next = how; await press(p, "Make my post"); await p.waitForURL(/\/posts\//);
    if (how === "ok") await ready(p); else await p.getByText("I couldn't make this one.").waitFor({ timeout: 30_000 });
  }
  check("a failed first picture says so and costs nothing", await p.getByText("It didn't use anything from your month.").isVisible()); await look(p, "phone-22-failed");
  await press(p, "Try again"); await ready(p); check("Try again works", true);
  await go(p, "/new"); plan.next = "down"; await press(p, "Make my post"); await p.waitForURL(/\/posts\//); await p.getByText("I couldn't start.").waitFor(); check("n8n switched off: a clear message at once", true);
  const square = (await sql("select id from public.lami_posts where size like 'Square%' limit 1"))[0].id;
  await go(p, `/posts/${square}/move`); await look(p, "phone-23-move-not-tall"); await p.getByRole("link", { name: "Make a tall one" }).click(); await p.waitForURL(/size=tall/);
  check("a square post offers a tall one", (await p.getByRole("radio", { name: "Story / Reel" }).getAttribute("aria-checked")) === "true");
  await go(p, "/posts"); await look(p, "phone-24-posts"); await go(d, "/posts"); await look(d, "desk-24-posts"); await go(d, "/"); await look(d, "desk-25-home");

  // settings and Sinhala, with very long names
  const lines = (sel) => p.locator(sel).first().evaluate(async (e) => { e.focus(); await new Promise((r) => setTimeout(r, 400)); const out = []; for (let x = e, i = 0; x && i < 6; x = x.parentElement, i++) { const c = getComputedStyle(x); if (c.outlineStyle !== "none" && parseFloat(c.outlineWidth) > 0) out.push(`outline ${x.tagName}`); if (/0px 0px 0px [1-9]/.test(c.boxShadow)) out.push(`glow ${x.tagName}`); } return out.join(", "); });
  const around = []; for (const [page, sel, want] of [["/", ".l-ask input", "glow FORM"], ["/ask", ".l-bar textarea", "glow FORM"], ["/customers", "main input[name=q]", "glow INPUT"], ["/settings", "main input.l-input", "glow INPUT"], ["/settings", "main textarea", "glow TEXTAREA"]]) { await go(p, page); const got = await lines(sel); if (got !== want) around.push(`${page} ${sel}: ${got || "nothing"}`); }
  check("a box you press gets one soft light, never two borders", !around.length, around.join(" | "));
  await go(p, "/settings"); await p.getByLabel("Your own rules").fill("Never use red."); await p.locator("fieldset", { hasText: "Posts in" }).last().locator(".l-chip", { hasText: "English" }).click(); await p.getByText("Dark luxury").click(); await p.locator("label.l-chip", { hasText: "සිංහල" }).click(); await look(p, "phone-26-settings");
  await press(p, "Save changes"); await p.getByText("සේව් වුණා").first().waitFor();
  const [s] = await sql("select style, rules, ui_language, post_language from public.lami_shops where owner_id = $1", [ann.id]);
  check("settings are saved and the app turns Sinhala", s.style === "Dark luxury" && s.post_language === "English" && s.rules === "Never use red." && s.ui_language === "si", JSON.stringify(s));
  await sql("update public.lami_posts set product_name = 'ඔයා කියන හැම දෙයක්ම ආයෙත් කියන නටන කැක්ටස් සෙල්ලම් බඩුව සහ USB චාජර් කේබලය', watch_words = '[\"අන්තර්ජාතිකකරණය\"]', sure = false where id = $1", [post]);
  await sql("update public.lami_shops set name = 'ශ්‍රී ලංකා තෑගි සහ සෙල්ලම් බඩු වෙළඳසැල මහනුවර' where owner_id = $1", [ann.id]);
  await Promise.all([[p, "phone"], [d, "desk"]].map(async ([x, n]) => { for (const [path, name] of [["/", "home"], ["/new", "new"], [`/posts/${post}`, "result"], [`/posts/${post}/move`, "move"], ["/calendar", "playlist"], ["/settings", "settings"], ["/comments", "comments"], ["/reports", "reports"], ["/brain", "brain"], ["/try", "try"], ["/connect", "connect"], ["/offers", "offers"], ["/ask", "ask"], ["/inbox", "inbox"], ["/orders", "orders"], ["/products", "products"], ["/photos", "photos"]]) { await go(x, path); await look(x, `${n}-30-si-${name}`); } }));
  await p.getByRole("button", { name: /English/ }).first().click(); await p.getByRole("heading", { name: "Photo library" }).waitFor(); check("the switch goes back to English", true);
  [annProduct] = await sql("select p.id from public.lami_products p join public.lami_shops s on s.id = p.shop_id where s.owner_id = $1 limit 1", [ann.id]);
  await go(d, `/posts/${post}`); await d.keyboard.press("Tab"); check("the keyboard can reach the page", await d.evaluate(() => document.activeElement !== document.body));
};

/* --------- Cara: customers, comments, orders, playlist and real sending (to a pretend Meta) --- */
const caraStory = async () => {
  const [shop] = await sql("insert into public.lami_shops (owner_id, name, about, phone, style, ready) values ($1, 'Cara Gifts', 'Gifts and toys', '077 555 0000', 'Let Lami choose', true) returning id", [cara.id]);
  const items = {};
  for (const [name, price, facts] of [["Dancing cactus toy", "1,700", "Sings, dances and repeats your voice"], ["Bottle juice blender", "1,650", "USB rechargeable"], ["Herbal pain oil", "2,400", "100 ml"]]) {
    const id = (items[name] = randomUUID()), path = `${shop.id}/products/${id}.jpg`;
    await root.storage.from("lami-files").upload(path, cactus, { contentType: "image/jpeg" });
    await sql("insert into public.lami_products (id, shop_id, name, price, facts, photo_path) values ($1, $2, $3, $4, $5, $6)", [id, shop.id, name, price, facts, path]);
  }
  await connect(sql, shop.id, "7");
  const live = (on) => sql("insert into public.lami_settings (key, value) values ('live_sending', $1) on conflict (key) do update set value = excluded.value", [JSON.stringify({ on })]);
  const m = metaSender(`http://localhost:${PORT}`), calls = () => meta.calls.filter((c) => c.method === "POST"), said = (c) => JSON.parse(c.body.text ?? c.body.message ?? "{}"), texts = () => calls().map((c) => c.body.text ? said(c).body : /^\{/.test(c.body.message ?? "") ? said(c).text : c.body.message ?? "");
  const quiet = async (ms = 1500) => { const n = calls().length; await new Promise((r) => setTimeout(r, ms)); return calls().length === n; };
  const chatOf = async (ext) => (await sql("select c.*, p.name, p.phone, p.address from public.lami_chats c join public.lami_people p on p.id = c.person_id where c.shop_id = $1 and p.external_id = $2", [shop.id, ext]))[0];

  // Meta's door
  const hub = (word) => fetch(`http://localhost:${PORT}/api/meta/lami?hub.mode=subscribe&hub.verify_token=${word}&hub.challenge=4242`);
  check("Meta's first question: right word yes, wrong word no", (await (await hub(WORD)).text()) === "4242" && (await hub("wrong-word-123")).status === 403);
  check("a message nobody signed is refused", (await m.post({ object: "page", entry: [] }, "another-secret")).status === 401);

  const p = await open(cara, PHONE), d = await open(cara, DESK);
  await go(d, "/brain");
  await d.getByLabel("Delivery", { exact: true }).fill("Island-wide Rs 350, 2 to 3 days."); await d.getByLabel("Payment", { exact: true }).fill("Cash on delivery"); await d.getByText("Funny", { exact: true }).first().click();
  await d.getByRole("button", { name: "Save", exact: true }).last().click();
  await until("brain saved", async () => { const [b] = await sql("select delivery, tone from public.lami_brains where shop_id = $1", [shop.id]); return b?.delivery.includes("Rs 350") && b.tone === "funny"; }); check("Lami's brain saves how he talks and the shop's facts", true);

  // locked: nothing leaves before the owner of Retexia switches it on
  await live(false); await sql("update public.lami_brains set replies = 'auto', comments = 'auto' where shop_id = $1", [shop.id]);
  await m.whatsapp("3337", "94770009999", "Early", "cactus price?"); await until("early chat", async () => (await chatOf("94770009999"))?.status === "needs_you");
  check("while the main switch is off nothing is sent, and the owner sees it", calls().length === 0); await live(true);

  // Home's switches
  await go(p, "/"); await look(p, "phone-40-home-busy");
  await p.getByRole("radiogroup", { name: "Messages" }).getByRole("radio", { name: "Suggest" }).click(); await until("suggest saved", async () => (await sql("select replies r from public.lami_brains where shop_id = $1", [shop.id]))[0].r === "suggest");
  await m.whatsapp("3337", "94771110000", "Sunil", "cactus price?"); await until("draft", async () => (await chatOf("94771110000"))?.draft?.text);
  check("Suggest: Lami writes, but sends nothing", calls().length === 0 && (await chatOf("94771110000")).draft.text.includes("1,700"));
  await go(d, `/inbox?chat=${(await chatOf("94771110000")).id}`); await d.getByText("Lami would say").waitFor(); await look(d, "desk-41-inbox"); await d.getByRole("button", { name: "Send this" }).dblclick();
  await until("sent", () => calls().length > 0); check("the owner presses Send this: one message goes to WhatsApp", (await quiet()) && calls().length === 1 && calls()[0].path.startsWith("/3337/messages") && texts()[0].includes("1,700") && calls()[0].token === "key-whatsapp7", JSON.stringify(calls().map((c) => c.path)));
  await go(p, "/"); await p.getByRole("radiogroup", { name: "Messages" }).getByRole("radio", { name: "By himself" }).click(); await until("auto saved", async () => (await sql("select replies r from public.lami_brains where shop_id = $1", [shop.id]))[0].r === "auto");

  // customers
  let n = calls().length;
  await m.whatsapp("3337", "94771234567", "Nimal Perera", "dancing cactus eka keeyada?", "wamid.same"); await m.whatsapp("3337", "94771234567", "Nimal Perera", "dancing cactus eka keeyada?", "wamid.same");
  await until("first answer", () => calls().length > n); check("the same message twice gets one answer, with the real price", (await quiet()) && calls().length === n + 1 && texts().at(-1).includes("1,700"));
  await m.whatsapp("3337", "94771234567", "Nimal Perera", "name Nimal, cactus oni 2, 0771234567, 12 Temple Road, Kandy");
  await until("order", async () => (await sql("select 1 from public.lami_orders where shop_id = $1", [shop.id])).length === 1); await until("thanks", () => calls().length === n + 2);
  const [o] = await sql("select * from public.lami_orders where shop_id = $1", [shop.id]);
  check("Lami takes the order in the chat: product, 2 pieces, phone and address", o.product_id === items["Dancing cactus toy"] && o.qty === 2 && o.phone.endsWith("771234567") && o.address.includes("Temple Road") && o.taken_by === "lami", JSON.stringify(o));
  n = calls().length;
  await m.messenger("1117", "9001", "This is broken, I want a refund"); await until("angry", async () => (await chatOf("9001"))?.status === "needs_you"); check("an angry customer goes to the owner and gets no robot answer", (await quiet(900)) && calls().length === n);
  await m.whatsapp("3337", "94772220000", "Kamal", "please invent something"); await until("guard", async () => (await chatOf("94772220000"))?.status === "needs_you"); check("a made-up price and phone number never leave Lami", (await quiet(900)) && !texts().some((x) => /999|0711111111/.test(x)) && !(await chatOf("94772220000")).draft);
  await m.whatsapp("3337", "94773330000", "Mala", "herbal pain oil price?"); await until("health", () => calls().length > n); check("a health product on WhatsApp: only the phone number, never the price", texts().at(-1).includes("077 555 0000") && !texts().at(-1).includes("2,400"), texts().at(-1));
  n = calls().length; await m.instagram("2227", "7001", "Hi! blender price?"); await until("instagram", () => calls().length > n); check("Instagram is answered through its own page", calls().at(-1).path === "/1117/messages" && texts().at(-1).includes("1,650"), calls().at(-1).path);
  n = calls().length; await m.messenger("1117", "9002", "blender price?"); await until("messenger", () => calls().length > n); await m.echo("1117", "9002", "Hello, this is the owner"); await until("paused", async () => (await chatOf("9002")).paused); n = calls().length; await m.messenger("1117", "9002", "ok and delivery?"); check("when the owner answers from the phone, Lami stays quiet there", await quiet());
  plan.brain = "credits"; await m.whatsapp("3337", "94774440000", "Ravi", "Hello, are you there?"); await until("no credits", async () => (await chatOf("94774440000"))?.status === "needs_you"); check("no credits left: the message is kept and the owner is told", (await quiet(700)) && calls().length === n); plan.brain = undefined;
  meta.state.fail = { status: 400, error: { message: "Outside window", code: 131047 } }; await m.whatsapp("3337", "94775550000", "Saman", "blender price?"); await until("failed send", async () => (await chatOf("94775550000"))?.why === "not_sent"); check("Meta refuses a message: it waits for the owner, it is not lost", Boolean((await chatOf("94775550000")).draft?.text));

  // comments
  n = calls().length; const c0 = calls().length;
  await m.comment("1117", "Sachini", "Cactus price?", "c-price"); await until("comment answered", () => calls().length >= c0 + 2);
  check("a price comment gets a public answer and a private message", calls().slice(c0).some((c) => c.path === "/c-price/comments") && calls().slice(c0).some((c) => c.path === "/1117/messages" && c.body.recipient.includes("c-price")), JSON.stringify(calls().slice(c0).map((c) => c.path)));
  await m.comment("1117", "Cheap Deals", "Same one cheaper, call 0712345678", "c-spam"); await until("hidden", () => calls().some((c) => c.path === "/c-spam" && c.body.is_hidden === "true")); check("another seller's number is hidden", true);
  n = calls().length; await m.comment("1117", "Ruwan", "Is this a scam?", "c-bad"); await until("bad comment", async () => (await sql("select action a from public.lami_comments where external_id = 'c-bad'"))[0]?.a === "needs_you"); check("a bad comment waits for the owner", calls().length === n);
  await m.igComment("2227", "amaya.r", "So cute 😍", "c-ig"); await until("ig comment", () => calls().some((c) => c.path === "/c-ig/replies")); check("an Instagram comment gets a reply", true);
  await go(p, "/comments"); await look(p, "phone-42-comments"); await p.getByLabel("Public answer").first().fill("Not at all. Come and see us in Kandy."); await p.getByRole("button", { name: "Answer", exact: true }).first().dblclick();
  await until("own answer", () => calls().some((c) => c.path === "/c-bad/comments")); check("the owner's own answer goes out once", (await quiet(900)) && calls().filter((c) => c.path === "/c-bad/comments").length === 1);

  // inbox, orders, customers
  await go(p, "/inbox"); await look(p, "phone-43-inbox"); await p.locator("a[href*='chat=']", { hasText: "Nimal" }).first().click(); await p.waitForURL(/chat=/); await p.getByText(/Order #\d+ saved/).first().waitFor(); await look(p, "phone-44-chat"); check("on a phone a chat opens on its own page, with the order in it", true);
  await go(d, "/inbox"); await d.waitForURL(/chat=/); check("on a computer the first chat opens by itself", await d.getByLabel("Your answer").isVisible());
  await go(d, `/inbox?chat=${(await chatOf("9001")).id}`); await d.getByLabel("Your answer").fill("I'm sorry! We'll send a new one today."); await d.getByRole("button", { name: "Send", exact: true }).click(); await until("owner's own message", () => texts().some((x) => x.includes("new one today")), 12_000).catch(async (e) => { console.log(await sql("select who, text, state, problem from public.lami_messages m join public.lami_chats c on c.id = m.chat_id where c.shop_id = $1 order by m.at desc limit 6", [shop.id]), await d.getByLabel("Your answer").inputValue()); throw e; }); check("the owner can write himself", true);
  await go(p, "/orders"); await look(p, "phone-45-orders"); await p.getByRole("button", { name: "Confirmed", exact: true }).first().click(); await until("confirmed", async () => (await sql("select status s from public.lami_orders where id = $1", [o.id]))[0].s === "confirmed"); check("one tap moves an order on", true);
  await press(p, "Add order"); { const w = win(p); await w.locator("select").selectOption({ label: await w.locator("select option", { hasText: "blender" }).first().innerText() }); await w.getByLabel("Name", { exact: true }).fill("Walk-in"); await w.getByLabel("Phone", { exact: true }).fill("0779998888"); await look(p, "phone-46-add-order", false); await w.getByRole("button", { name: "Save order" }).dblclick(); }
  await until("own order", async () => (await sql("select 1 from public.lami_orders where shop_id = $1 and taken_by <> 'lami'", [shop.id])).length > 0); await p.waitForTimeout(500); check("the owner can add an order; a double click adds one", (await sql("select 1 from public.lami_orders where shop_id = $1", [shop.id])).length === 2);
  const sheet = await (await p.request.get(`${APP}/orders/export`)).text(); check("the Excel file has the phone number with its first 0", sheet.includes('"0779998888"') && sheet.charCodeAt(0) === 0xfeff, sheet.slice(0, 200));
  await go(d, "/customers"); await look(d, "desk-47-customers"); check("customers are listed by themselves", await d.getByText("Nimal").first().isVisible()); await go(p, "/customers"); await look(p, "phone-47-customers");

  // test Lami: a practice chat stays inside
  n = calls().length; const badge = async () => (await root.rpc("lami_waiting", { p_shop: shop.id })).data.inbox, before = await badge();
  await go(p, "/try"); await p.getByLabel("Your message as a customer").fill("cactus price?"); await p.getByRole("button", { name: "Send", exact: true }).click(); await p.locator(".l-msg.in", { hasText: "1,700" }).waitFor(); await look(p, "phone-48-try");
  await go(d, "/try?on=instagram"); await d.getByText("An angry customer").click(); await d.getByText("The customer needs a person.").waitFor(); await look(d, "desk-48-try");
  check("practice chats are answered, never sent and never counted", calls().length === n && (await badge()) === before);

  // teach, offers, photos, products
  await go(d, "/brain#teach"); await d.locator("#teach").getByRole("button", { name: "Add" }).click(); { const w = win(d); await w.getByLabel("When a customer asks").fill("Is there a warranty?"); await w.getByLabel("Lami answers").fill("7 days, if it is broken when it comes."); await w.getByRole("button", { name: "Remember this" }).click(); } await until("taught", async () => (await sql("select 1 from public.lami_faqs where shop_id = $1", [shop.id])).length === 1); check("Lami can be taught an answer", true); await look(d, "desk-49-brain");
  await go(p, "/offers"); await p.getByRole("button", { name: "New offer" }).first().click(); { const w = win(p); await w.getByLabel("Name", { exact: true }).fill("New Year sale"); await w.getByLabel("The exact offer").fill("Buy 2 cactus toys, get free delivery"); await w.getByRole("button", { name: "Start the offer" }).click(); } await p.getByText("Buy 2 cactus toys, get free delivery").first().waitFor(); check("an offer is running", true); await look(p, "phone-50-offers");
  await go(p, "/photos"); await p.locator("input[type=file]").setInputFiles([photo("a.jpg"), photo("b.jpg")]); await until("photos", async () => (await sql("select 1 from public.lami_media where shop_id = $1", [shop.id])).length === 2); await p.getByRole("button", { name: "Make a product" }).first().waitFor(); await look(p, "phone-51-photos");
  await p.getByRole("button", { name: "Make a product" }).first().click(); { const w = win(p); await w.getByLabel("Product name").fill("Gift box"); await w.getByLabel("Price (Rs)").fill("950"); await w.getByRole("button", { name: "Save product" }).click(); } await until("product from photo", async () => (await sql("select 1 from public.lami_products where shop_id = $1 and name = 'Gift box'", [shop.id])).length === 1); check("a photo becomes a product", true); await go(p, "/products"); await look(p, "phone-52-products"); check("only the health product says: WhatsApp, phone only", (await p.getByText("WhatsApp: phone only").count()) === 1);

  // plan the week, draw one, approve, publish
  await go(p, "/calendar"); await press(p, "Yes, plan my week"); await look(p, "phone-53-plan", false); await win(p).getByRole("button", { name: "Fill my empty days" }).dblclick(); await p.locator("body").getByText("Your week is ready.").first().waitFor();
  const slots = await sql("select day::text d, title from public.lami_slots where shop_id = $1 order by day", [shop.id]); check("Plan my week: 7 ideas for 7 days, even after a double click", slots.length === 7 && new Set(slots.map((x) => x.d)).size === 7, JSON.stringify(slots.map((x) => x.d)));
  await go(p, "/calendar"); await look(p, "phone-54-playlist"); await go(d, "/calendar"); await look(d, "desk-54-playlist"); await go(d, "/calendar?view=month"); await look(d, "desk-55-month");
  await go(p, "/calendar"); await p.getByRole("button", { name: "Make it", exact: true }).first().dblclick(); await until("drawn", async () => (await sql("select p.id from public.lami_posts p join public.lami_slots s on s.post_id = p.id where p.shop_id = $1 and p.status = 'ready'", [shop.id])).length === 1);
  const [drawn] = await sql("select p.id, s.id slot from public.lami_posts p join public.lami_slots s on s.post_id = p.id where p.shop_id = $1", [shop.id]); check("Make it draws the idea once", (await sql("select 1 from public.lami_posts where shop_id = $1", [shop.id])).length === 1);
  await go(p, `/posts/${drawn.id}`); await press(p, "Approve"); await p.getByText("Great, it's in your calendar.").waitFor();
  await sql("update public.lami_slots set day = (now() at time zone 'Asia/Colombo')::date, time = '00:01' where id = $1", [drawn.slot]);
  const tick = (key) => fetch(`http://localhost:${PORT}/api/lami/tick`, { method: "POST", headers: { authorization: `Bearer ${key}` } });
  check("the clock needs its key", (await tick("wrong")).status === 401);
  n = calls().length; const both = await Promise.all([tick(env.POST_CRON_KEY), tick(env.POST_CRON_KEY)]); await tick(env.POST_CRON_KEY);
  const out = calls().slice(n).map((c) => c.path); check("an approved post goes to Facebook and Instagram once, even with two clocks", both.every((r) => r.ok) && out.filter((x) => x === "/1117/photos").length === 1 && out.filter((x) => x === "/2227/media_publish").length === 1, JSON.stringify([out, await Promise.all(both.map((r) => r.text())), await sql("select status, day::text, time, problem, post_id from public.lami_slots where id = $1", [drawn.slot]), await sql("select status, problem, tries from public.lami_sends where slot_id = $1", [drawn.slot]), await sql("select kind, status from public.lami_channels where shop_id = $1", [shop.id])]));
  check("and the playlist says it's posted", (await sql("select status s from public.lami_slots where id = $1", [drawn.slot]))[0].s === "posted");

  // ask Lami, reports, activity
  await go(p, "/ask"); await p.getByRole("button", { name: "Give me 3 funny post ideas" }).waitFor(); await p.getByLabel("Write to Lami").fill("We deliver island-wide for Rs 350"); await p.getByRole("button", { name: "Send", exact: true }).click(); await p.getByRole("button", { name: "Yes, remember this" }).waitFor(); await look(p, "phone-56-ask");
  check("Lami asks before he changes anything", (await sql("select 1 from public.lami_faqs where shop_id = $1", [shop.id])).length === 1); await p.getByRole("button", { name: "Yes, remember this" }).dblclick(); await until("remembered", async () => (await sql("select 1 from public.lami_faqs where shop_id = $1", [shop.id])).length === 2); await p.waitForTimeout(400); check("one yes does it once", (await sql("select 1 from public.lami_faqs where shop_id = $1", [shop.id])).length === 2);
  await Promise.all([[p, "phone"], [d, "desk"]].map(async ([x, k]) => { for (const y of ["reports", "activity", "connect", "", "brain", "comments", "orders", "products", "offers", "photos"]) { await go(x, `/${y}`); await look(x, `${k}-60-${y || "home"}`); } }));
  const [cost] = await sql("select count(*)::int n, sum(credits)::float c from public.lami_thoughts where shop_id = $1", [shop.id]); check("every thought has its real cost written down", cost.n > 5 && cost.c > 0.5, JSON.stringify(cost));
  // no secret in what the browser gets
  const page = await (await d.request.get(`${APP}/connect`)).text(); check("the pages never hold a channel key", !/key-(whatsapp|facebook|instagram)/.test(page));
  return shop.id;
};

/* ------------------------- Dina: a food shop, questions and designs, in Sinhala --- */
const dinaStory = async () => {
  const p = await open(dina, PHONE), d = await open(dina, DESK), job = async () => (await sql("select j.kind, j.request r, p.style from public.lami_jobs j join public.lami_posts p on p.id = j.post_id join public.lami_shops s on s.id = j.shop_id where s.owner_id = $1 order by j.created_at desc limit 1", [dina.id]))[0];
  const profile = async () => (await sql("select f.* from public.lami_profiles f join public.lami_shops s on s.id = f.shop_id where s.owner_id = $1", [dina.id]))[0];
  await go(p, "/welcome"); await p.getByRole("button", { name: /සිංහල/ }).click(); await p.getByLabel("කඩේ නම").fill("දිනා කිචන්"); await p.getByLabel("ඕඩර් ගන්න ෆෝන් නම්බර් එක").fill("077 222 3333"); await press(p, "ඊළඟට"); await step(p, 2);
  await pick(p, "කෑම"); await look(p, "phone-80-si-kind"); await press(p, "ඊළඟට"); await step(p, 3);
  check("a food shop is not asked about students", !(await p.getByText("තව ළමයි").count())); await pick(p, "තව ඕඩර්"); await look(p, "phone-81-si-goal"); await press(p, "ඊළඟට"); await step(p, 4);
  check("and is asked about its menu, not about warranty", await p.getByLabel("පැක් හරි මෙනු එක, මිලත් එක්ක").isVisible() && !(await p.getByLabel("වගකීම හරි මාරු කිරීම").count()));
  await p.getByLabel("ඔයාලා නම් දරලා තියෙන්නේ මොකටද?").fill("කීරිසම්බා ෆ්‍රයිඩ් රයිස්"); await p.locator(".l-chip", { hasText: "මගේ පැත්තට විතරයි" }).click(); await p.getByLabel("ඩිලිවරි ගාණ (රු.)").fill("Rs. 300"); await look(p, "phone-82-si-details"); await press(p, "ඊළඟට"); await step(p, 5);
  await p.getByRole("button", { name: "පාට #d62828" }).click(); await p.getByRole("button", { name: "පාට #fcbf49" }).click(); await p.getByRole("button", { name: "පාට #0077b6" }).click(); check("two colours at most: the oldest goes", (await p.locator("button[aria-pressed=true]").count()) === 2); await press(p, "ඊළඟට"); await step(p, 6);
  await p.getByLabel("බඩුවේ නම").fill("Fried Rice"); await p.getByLabel("මිල (රු.)").fill("950"); await p.locator("input[type=file]").setInputFiles(photo()); await press(p, "බඩුව සේව් කරන්න"); await step(p, 7);
  const boxes = p.locator("input[name=design]"); check("nine designs, the food one first", (await boxes.count()) === 9 && (await boxes.first().getAttribute("value")) === "Food night");
  check("every sample picture opens", (await p.locator(".l-pick img").evaluateAll((l) => Promise.all(l.map((i) => { i.loading = "eager"; return i.decode().then(() => i.naturalWidth); })))).every((w) => w >= 800));
  const tap = (n) => p.locator(`input[name=design][value="${n}"]`).click({ force: true });
  await tap("Food night"); await tap("Price cards"); await p.locator(`input[name=design][value="Family brand"]`).dispatchEvent("click"); check("a third design is not taken, and Lami says why", await p.getByText("උපරිම දෙකයි").isVisible() && !(await p.locator(`input[value="Family brand"]`).isChecked()));
  await p.getByRole("button", { name: "රස රෑ ලොකුවට බලන්න" }).click(); await win(p).locator("img").waitFor(); await look(p, "phone-83-si-design-big", false); await win(p).getByRole("button", { name: "වහන්න" }).click(); await look(p, "phone-84-si-designs");
  await press(p, "ඊළඟට"); await step(p, 8);
  check("the summary asks only for what the picked designs still need", await p.getByLabel("දැන් විශේෂ දෙයක් තියෙනවද?").isVisible() && await p.getByLabel("පැක් හරි මෙනු එක, මිලත් එක්ක").isVisible() && (await p.locator("form .l-field").count()) === 2);
  await p.getByLabel("පැක් හරි මෙනු එක, මිලත් එක්ක").fill("එක්කෙනෙක්ට: රු. 950\n4 දෙනෙක්ට: රු. 3,400"); await look(p, "phone-85-si-summary"); await go(d, "/welcome"); await look(d, "desk-85-si-summary");
  await press(p, "මගේ පළවෙනි පෝස්ට් එක හදමු"); await p.waitForURL(/\/new\?product=/);
  const f = await profile(); check("all answers are kept", f.kind === "food" && f.goal === "orders" && f.answers.packs.includes("3,400") && f.answers.delivery === "town" && f.designs.join() === "Food night,Price cards" && f.colours.length === 2, JSON.stringify(f));
  const [brain] = await sql("select delivery, extra from public.lami_brains where shop_id = $1", [f.shop_id]); check("and Lami uses them when he answers customers", brain.delivery === "Home delivery Rs 300." && brain.extra.includes("කීරිසම්බා"), JSON.stringify(brain));
  await p.getByLabel("දැන් විශේෂ දෙයක් තියෙනවද?").fill("සති අන්තයේ විතරයි"); await look(p, "phone-86-si-new"); await go(d, "/new"); await look(d, "desk-86-si-new");
  await p.getByRole("button", { name: "පෝස්ට් එක හදන්න" }).dblclick(); await p.waitForURL(/\/posts\//); await ready(p);
  let j = await job(); const m = j.r.more;
  check("the order asks for a new look, with the shop's taste and real details", j.style === "Let Lami choose" && m.likes.join() === "Food night,Price cards" && m.kind === "Food" && m.order_label === "ORDER NOW" && m.delivery_line === "HOME DELIVERY RS. 300" && JSON.stringify(m.post) === JSON.stringify([["Special now", "සති අන්තයේ විතරයි"]]) && m.details.some(([k, x]) => k === "Packs and prices" && x.includes("; ")) && m.colours.length === 2, JSON.stringify(m));
  const more = p.getByRole("region", { name: "තව ඩිසයින් එකක්" }).getByRole("link");
  check("a finished post offers the same product in 3 other designs", (await more.count()) === 3); await look(p, "phone-89-si-result"); await go(d, p.url().replace(/^https?:\/\/[^/]+/, "")); await look(d, "desk-89-si-result");
  // 👍 and 👎: kept at once, can be taken back, and the next order knows them.
  const vote = async () => (await sql("select j.result->'rating' r from public.lami_jobs j join public.lami_shops s on s.id = j.shop_id where s.owner_id = $1 and j.kind <> 'video' and j.step = 'done' order by j.created_at desc limit 1", [dina.id]))[0]?.r;
  const box = p.getByRole("region", { name: "ඔයාගේ අදහස" }), thumb = (n) => box.getByRole("button", { name: n });
  await thumb("ආසයි").click(); await until("a like is kept", async () => (await vote())?.v === 1); await look(p, "phone-90-si-liked");
  await thumb("ආසයි").click(); await until("a second tap takes it back", async () => !(await vote())); check("a like can be taken back", !(await thumb("අදහස").count()));
  await thumb("ආස නෑ").click(); await thumb("දේවල් වැඩියි").click(); await thumb("පාට").click(); await thumb("අකුරු").click(); await thumb("අකුරු").click();
  await until("fast taps", async () => (await vote())?.why?.join() === "colours,busy"); check("a dislike with reasons is kept, also when people tap fast", (await vote()).v === -1, JSON.stringify(await vote()));
  check("the buttons are big enough for a thumb", (await box.getByRole("button").evaluateAll((l) => l.map((x) => x.getBoundingClientRect().height))).every((h) => h >= 32) && (await thumb("ආසයි").boundingBox()).height >= 44); await look(p, "phone-91-si-disliked");
  await p.reload(); check("the vote is still there tomorrow", (await thumb("ආස නෑ").getAttribute("aria-pressed")) === "true" && (await thumb("පාට").getAttribute("aria-pressed")) === "true"); await go(d, p.url().replace(/^https?:\/\/[^/]+/, "")); await look(d, "desk-91-si-disliked");
  const post = p.url(); await go(p, "/brain"); check("Lami's brain shows what he learned", await p.getByText("පින්තූරේ දේවල් අඩුවෙන්").isVisible() && await p.getByText("මේ පාට ලොකුවට දාන්නේ නෑ").isVisible()); await look(p, "phone-92-si-taste"); await go(d, "/brain"); await look(d, "desk-92-si-taste");
  await go(p, "/posts"); check("All posts shows the vote", (await p.getByLabel("ආස නෑ").count()) === 1); await look(p, "phone-93-si-posts"); await p.goto(post);
  check("this post's answer is remembered", (await profile()).answers.special === "සති අන්තයේ විතරයි");
  await press(p, "අලුතෙන් හදන්න"); await win(p).getByRole("radio").nth(1).click(); await win(p).getByRole("button", { name: "ආයෙත් හදන්න" }).click(); await until("redo", async () => (await job()).kind === "redo"); j = await job();
  check("the next order knows the votes", j.r.more?.taste?.better?.join() === "busy" && j.r.more.taste.colours.join() === "#d62828" && !j.r.more.taste.worlds.paper, JSON.stringify(j.r.more?.taste));
  check("a simpler try keeps this post's look and the details", j.r.style === "Let Lami choose" && j.r.more?.kind === "Food" && Boolean(j.r.more.again) && Boolean(j.r.change), JSON.stringify(j)); await ready(p);
  await press(p, "අලුතෙන් හදන්න"); await win(p).getByRole("radio").nth(0).click(); await win(p).getByRole("button", { name: "ආයෙත් හදන්න" }).click(); await until("new idea", async () => (await sql("select count(*)::int n from public.lami_jobs j join public.lami_shops s on s.id = j.shop_id where s.owner_id = $1 and j.kind = 'redo'", [dina.id]))[0].n === 2); j = await job();
  check("a new idea without words is a completely new look", j.r.style === "Let Lami choose" && j.r.more?.again === "", JSON.stringify(j.r.more)); await ready(p);
  await go(p, "/new"); await p.getByRole("radio", { name: "ඉංග්‍රීසි" }).or(p.getByRole("radio", { name: "English" })).first().click();
  check("an English post can't take a Sinhala design yet, and the page says so", await p.getByRole("radio", { name: "රස රෑ" }).isDisabled() && await p.getByText("ඊළඟට ඉංග්‍රීසි").first().isVisible()); await look(p, "phone-87-si-new-english");
  await sql("insert into public.lami_products (shop_id, name, price, photo_path) select id, 'Kottu', '800', (select photo_path from public.lami_products x where x.shop_id = s.id limit 1) from public.lami_shops s where owner_id = $1", [dina.id]);
  await go(p, "/settings"); check("Settings shows the picked designs", await p.getByText("මිල කාඩ්").isVisible()); await look(p, "phone-88-si-settings");
  await go(p, "/welcome?step=7"); await p.locator(`input[value="Price cards"]`).dispatchEvent("click"); await press(p, "ඊළඟට"); await step(p, 8); await press(p, "සේව් කරන්න"); await p.waitForURL(/\/settings/); check("a finished shop can change its designs later", (await profile()).designs.join() === "Food night");
  const { data: tried } = await dina.client.from("lami_jobs").update({ result: {} }).select(); check("votes can be changed only through the site", !tried?.length);
  const { data } = await dina.client.from("lami_profiles").update({ goal: "brand" }).select(); check("answers can be changed only through the site", !data?.length && (await profile()).goal === "orders");
};

/* ---------------------------------------- Ben: another shop, limits, keys --- */
const benStory = async (caraShop) => {
  const b2 = await open(ben, PHONE);
  await go(b2, "/welcome");
  await b2.getByLabel("Shop name").fill("Ben Books"); await b2.getByLabel("Phone number for orders").fill("0771111111"); await press(b2, "Next"); await step(b2, 2);
  await pick(b2, "Something else"); await press(b2, "Next"); await step(b2, 3); await pick(b2, "More calls"); await press(b2, "Next"); await step(b2, 4); await press(b2, "Next"); await step(b2, 5); await press(b2, "Next"); await step(b2, 6);
  await b2.getByLabel("Product name").fill("Notebook"); await b2.locator("input[type=file]").setInputFiles(photo()); await press(b2, "Save product"); await step(b2, 7); await press(b2, "Let Lami choose for me"); await step(b2, 8); await press(b2, "Look around first"); await b2.waitForURL((u) => u.pathname === "/");
  check("empty answers are fine: the setup still finishes", true);
  const tries = await b2.evaluate(async ([a, c]) => Promise.all([`/media/post/${a}`, `/media/video/${a}`, `/media/product/${c}`, `/status/${a}`, `/posts/${a}`, `/posts/${a}/move`].map(async (u) => [u.split("/").slice(1, 3).join("/"), (await fetch(u, { redirect: "manual" })).status])), [post, annProduct.id]);
  check("Ben can't open Ann's posts, pictures, video, product or status", tries.every(([, st]) => st === 404), JSON.stringify(tries));
  const all = ["lami_shops", "lami_products", "lami_posts", "lami_jobs", "lami_profiles", "lami_brains", "lami_faqs", "lami_media", "lami_campaigns", "lami_slots", "lami_channels", "lami_people", "lami_chats", "lami_messages", "lami_comments", "lami_orders", "lami_talks", "lami_sends", "lami_events", "lami_thoughts"];
  const [mineIs] = await sql("select id from public.lami_shops where owner_id = $1", [ben.id]), leaks = [];
  for (const x of all) { const { data } = await ben.client.from(x).select("*"); if ((data ?? []).some((r) => (x === "lami_shops" ? r.id : r.shop_id) !== mineIs.id)) leaks.push(x); }
  check("straight from the database Ben sees only his own shop, in all 20 tables", leaks.length === 0, leaks.join(", "));
  const [chat] = await sql("select id from public.lami_chats where shop_id = $1 limit 1", [caraShop]);
  await go(b2, `/inbox?chat=${chat.id}`); check("Ben can't open Cara's chat", !(await b2.getByLabel("Your answer").isVisible().catch(() => false)));
  check("Ben can't change his limits, access, orders or the main switch", (await ben.client.from("lami_shops").update({ limits: { posts: 999 } }).select()).data?.length !== 1 && !(await ben.client.from("lami_settings").select("*")).data?.length && Boolean((await ben.client.from("lami_access").insert({ user_id: guest.id })).error) && Boolean((await ben.client.from("lami_orders").insert({ shop_id: mineIs.id, number: 1 })).error));
  check("Ben can't read files from the bucket", Boolean((await ben.client.storage.from("lami-files").download((await sql("select picture_path p from public.lami_posts where id = $1", [post]))[0].p)).error));
  await go(b2, "/new"); const jobs = async () => (await sql("select count(*)::int n from public.lami_jobs where shop_id = $1", [mineIs.id]))[0].n;
  await b2.route("**/new", async (r) => { const q = r.request(); if (q.method() !== "POST") return r.continue(); const [bp] = await sql("select id from public.lami_products where name = 'Notebook'"); return r.continue({ postData: (q.postData() ?? "").replaceAll(bp.id, annProduct.id) }); });
  await press(b2, "Make my post"); await b2.getByRole("alert").filter({ hasText: /\w/ }).first().waitFor(); check("an order for another shop's product is refused on the server", (await jobs()) === 0 && b2.url().includes("/new")); await b2.unroute("**/new");
  await sql("insert into public.lami_posts (id, shop_id, product_name, status, size, style) select gen_random_uuid(), id, 'x', 'failed', 'Post (4:5)', 'Clean and minimal' from public.lami_shops where owner_id = $1", [ben.id]);
  await sql("insert into public.lami_jobs (shop_id, post_id, kind, click, step, request) select p.shop_id, p.id, 'post', gen_random_uuid(), 'done', '{}' from public.lami_posts p join public.lami_shops s on s.id = p.shop_id, generate_series(1, 30) where s.owner_id = $1", [ben.id]);
  await press(b2, "Make my post"); await b2.getByText("You've used all your posts for this month").first().waitFor(); check("the 31st post is refused by the server, even from an old page", (await jobs()) === 30);
  await go(b2, "/new"); check("and the button is off after that", await b2.getByRole("button", { name: "Make my post" }).isDisabled()); await look(b2, "phone-70-limit");
  await b2.context().setOffline(true); await b2.getByRole("button", { name: "Add a product" }).click(); await b2.getByLabel("Product name").fill("Pen"); await b2.locator("input[type=file]").setInputFiles(photo()); await press(b2, "Save product"); await b2.getByText("No internet just now").waitFor(); check("no internet: a clear message", true); await b2.context().setOffline(false);
  const html = await (await b2.request.get(`${APP}/new`)).text(), scripts = await b2.evaluate(async () => (await Promise.all([...document.scripts].filter((x) => x.src).map((x) => fetch(x.src).then((r) => r.text())))).join("\n"));
  check("no secret key, n8n address or file path in the pages", ![env.SUPABASE_SERVICE_ROLE_KEY, `:${N8N}/`, "SERVICE_ROLE", META_SECRET, WORD].some((x) => (html + scripts).includes(x)) && !/lami-files/.test(html + scripts));
};

try {
  const only = process.env.ONLY?.split(",") ?? ["door", "ann", "cara", "dina", "ben"];
  const [, , shopId] = await Promise.all([only.includes("door") && story("door", door), only.includes("ann") && story("Ann", annStory), only.includes("cara") && story("Cara", caraStory), only.includes("dina") && story("Dina", dinaStory)]);
  if (only.includes("ben") && annProduct && shopId) await story("Ben", () => benStory(shopId));
} catch (e) {
  bad.push(`stopped: ${String(e).split("\n")[0]}`);
  console.log(e);
  for (const c of browser.contexts()) for (const [i, pg] of c.pages().entries()) await pg.screenshot({ path: join(SHOTS, `stopped-${browser.contexts().indexOf(c)}-${i}.png`) }).catch(() => {});
  console.log(app.log().slice(-1500));
}
check("no errors in the browser console", errors.length === 0, [...new Set(errors)].slice(0, 5).join(" | "));
check("nothing too wide, cut off or too small to tap", wide.length === 0, `\n      ${wide.join("\n      ")}`);
console.log(`\n${good} passed, ${bad.length} failed${bad.length ? `:\n - ${bad.join("\n - ")}` : ""}\nScreenshots: ${SHOTS}`);
await browser.close(); hook.close(); stop();
process.exit(bad.length ? 1 : 0);
