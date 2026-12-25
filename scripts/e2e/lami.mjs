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
const env = { ...process.env, NODE_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: DB, NEXT_PUBLIC_SUPABASE_ANON_KEY: key("anon"), SUPABASE_SERVICE_ROLE_KEY: key("service_role"), NEXT_PUBLIC_SITE_URL: "http://localhost:3100", NEXT_PUBLIC_WEB_URL: "http://localhost:3100", NEXT_PUBLIC_ADMIN_URL: "http://localhost:3101", NEXT_PUBLIC_COOKIE_DOMAIN: "" };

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
  const { job } = JSON.parse(body || "{}");
  const how = plan.next; plan.next = "ok"; plan.seen.push(job);
  if (how === "down") { res.writeHead(500).end(); return; }
  res.end("ok");
  const { data: claimed } = await root.rpc("lami_claim", { p_job: job });
  if (!claimed) return;
  const [j] = await sql("select j.kind, j.shop_id, j.post_id, p.size from public.lami_jobs j join public.lami_posts p on p.id = j.post_id where j.id = $1", [job]);
  const wait = () => new Promise((r) => setTimeout(r, plan.step));
  for (const s of ["thinking", "drawing", "checking"]) { await root.rpc("lami_step", { p_job: job, p_step: s }); if (plan.hold === s) await until("hold", () => plan.hold !== s, 60_000); await wait(); if (how === "fail" && s === "drawing") { await root.rpc("lami_finish", { p_job: job, p_result: { ok: false, problem: "Google is busy right now. Try again in a minute." } }); return; } }
  const video = j.kind === "video";
  const path = `${j.shop_id}/${j.post_id}/${randomUUID()}.${video ? "mp4" : "jpg"}`;
  const ratio = j.size.includes("9:16") ? [900, 1600] : j.size.includes("1:1") ? [1200, 1200] : [1200, 1500];
  const bytes = video ? FILM : await sharp(OURS).resize(ratio[0], ratio[1], { fit: "cover", position: "top" }).jpeg().toBuffer();
  const up = await root.storage.from("lami-files").upload(path, bytes, { contentType: video ? "video/mp4" : "image/jpeg" });
  if (up.error) console.log("upload:", up.error.message);
  await root.rpc("lami_finish", { p_job: job, p_result: { ok: true, path, good: how !== "unsure", wrong: how === "unsure" ? ["පටිගත", "ශ්‍රී"] : [], headline: "ඔයා කියන එකම කියවනවා!", caption: LONG_CAPTION, tries: 1, credits: 6, cost_lkr: 10, notes: [], memory: { headline: "x" } } });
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
await sql("insert into public.lami_settings (key, value) values ('webhooks', $1) on conflict (key) do update set value = excluded.value", [JSON.stringify({ post: `http://127.0.0.1:${N8N}/post`, video: `http://127.0.0.1:${N8N}/video` })]);
const [ann, ben, guest] = [await person("ann@lami.test", "Ann", true), await person("ben@lami.test", "Ben", true), await person("guest@lami.test", "Guest", false)];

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
  console.log(`Practice Lami is open: http://lami.localhost:${N8N}/enter`);
  process.on("SIGTERM", () => process.exit(0)); process.on("SIGINT", () => process.exit(0));
  await new Promise(() => {});
}

const browser = await chromium.launch({ channel: "chromium" });
const PHONE = { viewport: { width: Number(process.env.WIDTH ?? 390), height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, DESK = { viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1 };
const errors = [];
const open = async (who, size) => {
  const c = await browser.newContext({ ...size, permissions: ["clipboard-read", "clipboard-write"] });
  if (who) await c.addCookies(who.cookies);
  const p = await c.newPage();
  p.setDefaultTimeout(15_000);
  // Only Lami's own page: Next.js repeats every title in a hidden "route announcer" for screen readers.
  p.getByText = (...a) => p.locator(".lami").getByText(...a).filter({ visible: true });
  p.getByRole = (...a) => p.locator(".lami").getByRole(...a);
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
    const out = [...document.querySelectorAll(".lami *")].filter((e) => { const b = e.getBoundingClientRect(); if (!b.width || b.right <= w + 1) return false; for (let x = e.parentElement; x; x = x.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(x).overflowX)) return false; return true; }).slice(0, 3).map((e) => `${e.tagName}.${String(e.className?.baseVal ?? e.className).slice(0, 40)}`);
    const small = [...document.querySelectorAll(".lami button, .lami a, .lami input:not(.l-hide), .lami textarea")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.height && b.height < 38 && getComputedStyle(e).display !== "inline"; }).slice(0, 3).map((e) => `${e.tagName} "${(e.textContent || "").trim().slice(0, 20)}" ${Math.round(e.getBoundingClientRect().height)}px`);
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

try {
  /* ------------------------------------------------------------ the door --- */
  console.log("\nThe door");
  let p = await open(null, PHONE);
  await go(p, "/");
  check("a visitor sees Lami's hello and no shop", (await p.getByRole("heading", { level: 1 }).innerText()).includes("Lami"));
  await look(p, "phone-01-hello");
  await p.getByRole("button", { name: /සිංහල/ }).click();
  await p.getByRole("heading", { name: /ලාමි/ }).waitFor();
  check("the hello page speaks Sinhala after one tap", true);
  await look(p, "phone-01-hello-si");
  const door = await fetch(`${APP}/new`.replace("lami.localhost", "localhost"), { redirect: "manual", headers: { "x-forwarded-host": `lami.localhost:${PORT}` } });
  check("inside pages ask a visitor to sign in", door.status === 307 && /\/auth\/start/.test(door.headers.get("location") ?? ""), `${door.status}`);
  const hi = await fetch(`http://localhost:${PORT}/media/logo/me`, { redirect: "manual", headers: { "x-forwarded-host": `lami.localhost:${PORT}` } });
  check("pictures are closed for visitors", hi.status !== 200, `${hi.status}`);
  p = await open(guest, PHONE);
  await go(p, "/");
  check("a Retexia customer who isn't invited is stopped", p.url().endsWith("/closed"), p.url());
  await look(p, "phone-02-closed");
  p = await open(null, DESK); await go(p, "/"); await look(p, "desk-01-hello");

  /* --------------------------------------------------------- first setup --- */
  console.log("\nFirst setup (an empty shop)");
  p = await open(ann, PHONE);
  await go(p, "/");
  await p.waitForURL(/\/welcome/);
  check("a new shop starts at the setup", true);
  await look(p, "phone-03-setup-shop");
  await p.getByLabel("Shop name").fill("Gift Garden");
  await p.getByLabel("What do you sell?").fill("Funny gifts and toys");
  await p.getByLabel("Phone number for orders").fill("077 123 4567");
  await press(p, "Next");
  await p.waitForURL(/step=2/);
  await look(p, "phone-04-setup-logo");
  await p.locator("input[type=file]").setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") });
  check("a wrong file gets a friendly message", await p.getByText("Please choose a JPG, PNG or WebP photo.").isVisible());
  await p.locator("input[type=file]").setInputFiles(photo("logo.png", await sharp({ create: { width: 500, height: 300, channels: 4, background: "#005de0" } }).png().toBuffer(), "image/png"));
  await p.getByText("Choose another").waitFor();
  check("the logo is saved and shown", await p.locator("img[src*='/media/logo/']").evaluate((i) => i.decode().then(() => i.naturalWidth > 0)));
  await press(p, "Next");
  await p.waitForURL(/step=3/);
  await press(p, "Save product").catch(() => {});
  await p.getByLabel("Product name").fill("Dancing cactus toy");
  await press(p, "Save product");
  check("no photo: Lami asks for it", await p.getByText("Please add a photo first.").isVisible());
  await p.getByLabel("Price (Rs)").fill("1,700");
  await p.getByLabel("True facts").fill("Sings, dances and repeats your voice");
  await p.locator("input[type=file]").setInputFiles(photo());
  await look(p, "phone-05-setup-product");
  await press(p, "Save product");
  await p.waitForURL(/step=4/);
  await p.getByText("Bright and funny").click();
  await look(p, "phone-06-setup-style");
  await press(p, "Start with Lami");
  await p.waitForURL((u) => u.pathname === "/");
  await p.getByText("Shall we make your first post?").waitFor();
  check("setup ends on Home", true);
  await look(p, "phone-07-home-empty");
  let d = await open(ann, DESK); await go(d, "/"); await look(d, "desk-07-home-empty");
  await go(d, "/calendar"); await look(d, "desk-08-calendar-empty");

  /* ------------------------------------------------------------ new post --- */
  console.log("\nNew post");
  await p.getByRole("link", { name: "New post" }).last().click();
  await p.waitForURL(/\/new/);
  await p.getByLabel("Say what you want, in your own words").fill("Show it on a study table. Make it funny!");
  await look(p, "phone-08-new");
  await press(p, "More");
  await p.getByText("Story / Reel").click();
  await look(p, "phone-09-new-more");
  plan.hold = "thinking";
  const seen = plan.seen.length;
  await p.getByRole("button", { name: "Make my post" }).dblclick();
  await p.waitForURL(/\/posts\//);
  const post = p.url().split("/posts/")[1];
  await p.getByText("Thinking of ideas").waitFor();
  await p.waitForTimeout(600);
  check("a double click makes one order, sent once", plan.seen.length === seen + 1 && (await sql("select count(*)::int n from public.lami_jobs"))[0].n === 1);
  await look(p, "phone-10-waiting-thinking");
  await go(p, "/");
  await p.getByText("I'm working on").waitFor();
  check("people can leave: Home shows the work", true);
  await look(p, "phone-11-home-working");
  await go(p, `/posts/${post}/move`);
  check("no video from a post that's still being made", p.url().endsWith(post), p.url());
  plan.hold = "drawing";
  await p.getByText("Drawing it now").waitFor();
  await look(p, "phone-12-waiting-drawing");
  await go(d, `/posts/${post}`); await look(d, "desk-12-waiting");
  plan.hold = null;
  await ready(p);
  check("the picture appears by itself", await p.locator("img[src*='/media/post/']").first().evaluate((i) => i.decode().then(() => i.naturalWidth > 300)));
  await look(p, "phone-13-result");
  await go(d, `/posts/${post}`); await ready(d); await look(d, "desk-13-result");

  /* -------------------------------------------------------------- result --- */
  console.log("\nResult buttons");
  await press(p, "Copy caption");
  await p.getByText("Copied").waitFor();
  check("Copy caption copies it", (await p.evaluate(() => navigator.clipboard.readText())).includes("කැක්ටස්"));
  const file = await Promise.all([p.waitForEvent("download"), p.getByRole("link", { name: "Download", exact: true }).click()]).then(([x]) => x);
  check("Download gives a JPG", file.suggestedFilename().endsWith(".jpg"), file.suggestedFilename());
  for (const [name, style] of [["More simple", "Clean and minimal"], ["More detailed", "Full and detailed"], ["Redo", null]]) {
    if (name === "Redo") plan.next = "unsure";
    await p.getByRole("button", { name, exact: true }).dblclick().catch(() => {});
    await p.getByText(/Thinking of ideas|Got it|Drawing it|Reading every/).first().waitFor();
    await ready(p);
    const [j] = await sql("select kind, request->>'style' style, request->>'wish' wish from public.lami_jobs order by created_at desc limit 1");
    check(`${name} makes a new try and remembers the wish`, j.kind === "redo" && (!style || j.style === style) && j.wish.includes("study table"), JSON.stringify(j));
  }
  check("double clicks on redo made 3 tries, not 6", (await sql("select count(*)::int n from public.lami_jobs where kind = 'redo'"))[0].n === 3);
  check("unsure words are shown honestly", await p.getByText("Please read it carefully before you say yes.").isVisible() && await p.getByText("පටිගත, ශ්‍රී").isVisible());
  await look(p, "phone-14-result-unsure");
  plan.next = "fail";
  await press(p, "Redo");
  await p.getByText("so I kept your old picture").waitFor({ timeout: 30_000 });
  check("a failed redo keeps the old picture and isn't counted", await p.getByText("7 redos left this month").isVisible());
  await look(p, "phone-15-redo-failed");

  /* --------------------------------------------------------------- video --- */
  console.log("\nMake it move");
  await p.getByRole("link", { name: "Make it move" }).click();
  await p.getByText("How should it move?").waitFor();
  await p.getByText("Crazy mix").click();
  await p.getByText("Baila", { exact: true }).click();
  await look(p, "phone-16-move");
  await go(d, `/posts/${post}/move`); await look(d, "desk-16-move");
  const still = await d.evaluate(() => [...document.querySelectorAll(".l-stage")].filter((x) => { const a = x.querySelector("b").getAnimations()[0]; return !a || a.playState !== "running" || !a.effect.getKeyframes().length; }).map((x) => x.className));
  check("all 11 move cards really move", still.length === 0 && (await d.locator(".l-stage").count()) === 11, still.join(", "));
  plan.hold = "drawing";
  await p.getByRole("button", { name: "Make it move" }).dblclick();
  await p.getByText("Making the video now").waitFor();
  await look(p, "phone-17-waiting-video");
  plan.hold = null;
  await p.locator("video").waitFor({ timeout: 40_000 });
  const [vj] = await sql("select count(*)::int n, max(request->>'music') music, max(request->>'length') length, max(request->>'quality') quality from public.lami_jobs where kind = 'video'");
  check("one video, with the chosen music, 5 seconds, test quality", vj.n === 1 && vj.music === "Baila style" && vj.length === "5 seconds" && vj.quality.startsWith("Test"), JSON.stringify(vj));
  if (process.env.VIDEO) check("the video plays", await p.locator("video").evaluate((v) => new Promise((r) => { v.muted = true; v.onplaying = () => r(true); v.onerror = () => r(false); setTimeout(() => r(false), 8000); v.play().catch(() => r(false)); })));
  await look(p, "phone-18-result-video");
  await press(p, "Picture"); check("switch between picture and video", await p.locator("img[src*='/media/post/']").first().isVisible());

  /* ------------------------------------------------- approve and calendar --- */
  console.log("\nApprove, calendar, home");
  await press(p, "Approve");
  await p.getByText("Great, it's in your calendar.").waitFor();
  await look(p, "phone-19-approved");
  const next = await p.locator("input[type=date]").inputValue();
  const later = new Date(Date.parse(next) + 86400_000).toISOString().slice(0, 10);
  await p.locator("input[type=date]").fill(later);
  await until("new day saved", async () => (await sql("select day::text d from public.lami_posts where id = $1", [post]))[0].d === later);
  check("the day can be changed", true);
  await go(p, `/calendar?m=${later.slice(0, 7)}`);
  check("the post is on its day in the calendar", (await p.locator(`ol a[href='/posts/${post}']`).count()) === 1);
  await look(p, "phone-20-calendar"); await go(d, `/calendar?m=${later.slice(0, 7)}`); await look(d, "desk-20-calendar");
  await p.getByRole("link", { name: "Month after" }).click(); await p.waitForURL((u) => !u.search.includes(later.slice(0, 7))); check("months can be turned", true);
  await go(p, `/posts/${post}`); await press(p, "Take back my yes"); await ready(p); check("a yes can be taken back", true);

  // more posts for a full home
  for (const [size, how] of [["Post", "ok"], ["Square", "ok"], ["Post", "fail"]]) {
    await go(p, "/new"); await press(p, "More"); await p.locator("label", { hasText: new RegExp(`^${size}$`) }).click();
    plan.next = how; await press(p, "Make my post"); await p.waitForURL(/\/posts\//);
    if (how === "ok") await ready(p); else await p.getByText("I couldn't make this one.").waitFor({ timeout: 30_000 });
  }
  check("a failed first picture says so and costs nothing", await p.getByText("It didn't use anything from your month.").isVisible());
  await look(p, "phone-21-failed");
  await press(p, "Try again"); await ready(p); check("Try again works", true);
  plan.next = "fail"; await go(p, "/new"); await press(p, "Make my post"); await p.getByText("I couldn't make this one.").waitFor({ timeout: 30_000 });
  await go(p, "/new"); plan.next = "down"; await press(p, "Make my post"); await p.waitForURL(/\/posts\//); await p.getByText("I couldn't start.").waitFor();
  check("n8n switched off: a clear message at once", true);
  await go(p, "/"); await look(p, "phone-22-home"); await go(d, "/"); await look(d, "desk-22-home");
  const square = (await sql("select id from public.lami_posts where size like 'Square%' limit 1"))[0].id;
  await go(p, `/posts/${square}/move`); await look(p, "phone-23-move-not-tall");
  await p.getByRole("link", { name: "Make a tall one" }).click(); await p.waitForURL(/size=tall/);
  check("a square post offers a tall one", await p.locator("input[name=size]").nth(1).isChecked());
  await go(p, `/posts/${square}`); await ready(p); await look(p, "phone-24-result-square");
  await go(d, "/new"); await press(d, "More"); await look(d, "desk-09-new");

  /* ------------------------------------------------------------ settings --- */
  console.log("\nSettings, comments, reports, Sinhala");
  await go(p, "/settings");
  await p.getByLabel("Your own rules").fill("Never use red.");
  await p.getByText("Dark luxury").click();
  await p.locator("label.l-chip", { hasText: "සිංහල" }).click();
  await look(p, "phone-25-settings");
  await press(p, "Save changes");
  await p.getByText("සේව් වුණා").first().waitFor();
  const [s] = await sql("select style, rules, ui_language from public.lami_shops where owner_id = $1", [ann.id]);
  check("settings are saved and the app turns Sinhala", s.style === "Dark luxury" && s.rules === "Never use red." && s.ui_language === "si", JSON.stringify(s));
  await sql("update public.lami_posts set product_name = 'ඔයා කියන හැම දෙයක්ම ආයෙත් කියන නටන කැක්ටස් සෙල්ලම් බඩුව සහ USB චාජර් කේබලය', watch_words = '[\"අන්තර්ජාතිකකරණය\"]', sure = false where id = $1", [post]);
  await sql("update public.lami_shops set name = 'ශ්‍රී ලංකා තෑගි සහ සෙල්ලම් බඩු වෙළඳසැල මහනුවර' where owner_id = $1", [ann.id]);
  for (const [path, name] of [["/", "home"], ["/new", "new"], [`/posts/${post}`, "result"], [`/posts/${post}/move`, "move"], ["/calendar", "calendar"], ["/settings", "settings"], ["/comments", "comments"], ["/reports", "reports"]]) {
    await go(p, path); await look(p, `phone-30-si-${name}`); await go(d, path); await look(d, `desk-30-si-${name}`);
  }
  await p.getByRole("button", { name: /English/ }).first().click(); await p.getByText("I'll tell you every week").waitFor();
  check("the switch goes back to English", true);
  await look(p, "phone-31-reports"); await go(p, "/comments"); await look(p, "phone-31-comments"); await go(d, "/settings"); await look(d, "desk-31-settings");

  /* ---------------------------------------------------------- two shops --- */
  console.log("\nTwo shops, limits, keys");
  const b2 = await open(ben, PHONE);
  await go(b2, "/welcome");
  await b2.getByLabel("Shop name").fill("Ben Books"); await b2.getByLabel("Phone number for orders").fill("0771111111"); await press(b2, "Next"); await b2.waitForURL(/step=2/); await press(b2, "Skip for now"); await b2.waitForURL(/step=3/);
  await b2.getByLabel("Product name").fill("Notebook"); await b2.locator("input[type=file]").setInputFiles(photo()); await press(b2, "Save product"); await b2.waitForURL(/step=4/); await press(b2, "Start with Lami"); await b2.waitForURL((u) => u.pathname === "/");
  const [annProduct] = await sql("select p.id from public.lami_products p join public.lami_shops s on s.id = p.shop_id where s.owner_id = $1", [ann.id]);
  const tries = await b2.evaluate(async ([a, c]) => Promise.all([`/media/post/${a}`, `/media/video/${a}`, `/media/product/${c}`, `/status/${a}`, `/posts/${a}`, `/posts/${a}/move`].map(async (u) => [u.split("/").slice(1, 3).join("/"), (await fetch(u, { redirect: "manual" })).status])), [post, annProduct.id]);
  check("Ben can't open Ann's posts, pictures, video, product or status", tries.every(([, st]) => st === 404), JSON.stringify(tries));
  const seenByBen = await Promise.all(["lami_shops", "lami_products", "lami_posts", "lami_jobs"].map(async (x) => (await ben.client.from(x).select("*")).data?.length));
  check("straight from the database Ben sees only his own rows", JSON.stringify(seenByBen) === "[1,1,0,0]", JSON.stringify(seenByBen));
  check("Ben can't change his limits, access or n8n settings", (await ben.client.from("lami_shops").update({ limits: { posts: 999 } }).select()).data?.length !== 1 && !(await ben.client.from("lami_settings").select("*")).data?.length && Boolean((await ben.client.from("lami_access").insert({ user_id: guest.id })).error));
  check("Ben can't read files from the bucket", Boolean((await ben.client.storage.from("lami-files").download((await sql("select picture_path p from public.lami_posts where id = $1", [post]))[0].p)).error));
  // a stolen product id from another shop, sent by hand
  await go(b2, "/new"); const before = plan.seen.length;
  await b2.route("**/new", async (r) => { const q = r.request(); if (q.method() !== "POST") return r.continue(); const [bp] = await sql("select id from public.lami_products where name = 'Notebook'"); return r.continue({ postData: (q.postData() ?? "").replaceAll(bp.id, annProduct.id) }); });
  await press(b2, "Make my post"); await b2.getByRole("alert").filter({ hasText: /\w/ }).first().waitFor();
  check("an order for another shop's product is refused on the server", plan.seen.length === before && b2.url().includes("/new"));
  await b2.unroute("**/new");
  await sql("insert into public.lami_posts (id, shop_id, product_name, status, size, style) select gen_random_uuid(), id, 'x', 'failed', 'Post (4:5)', 'Clean and minimal' from public.lami_shops where owner_id = $1", [ben.id]);
  await sql("insert into public.lami_jobs (shop_id, post_id, kind, click, step, request) select p.shop_id, p.id, 'post', gen_random_uuid(), 'done', '{}' from public.lami_posts p join public.lami_shops s on s.id = p.shop_id, generate_series(1, 30) where s.owner_id = $1", [ben.id]);
  await press(b2, "Make my post"); await b2.getByText("You've used all your posts for this month").first().waitFor();
  check("the 31st post is refused by the server, even from an old page", plan.seen.length === before);
  await go(b2, "/new"); check("and the button is off after that", await b2.getByRole("button", { name: "Make my post" }).isDisabled()); await look(b2, "phone-26-limit");
  await b2.context().setOffline(true); await b2.getByRole("button", { name: "Add a product" }).click(); await b2.getByLabel("Product name").fill("Pen"); await b2.locator("input[type=file]").setInputFiles(photo()); await press(b2, "Save product"); await b2.getByText("No internet just now").waitFor(); check("no internet: a clear message", true); await b2.context().setOffline(false);
  const html = await (await b2.request.get(`${APP}/new`)).text();
  const scripts = await b2.evaluate(async () => (await Promise.all([...document.scripts].filter((x) => x.src).map((x) => fetch(x.src).then((r) => r.text())))).join("\n"));
  check("no secret key, n8n address or file path in the pages", ![env.SUPABASE_SERVICE_ROLE_KEY, `:${N8N}/`, "SERVICE_ROLE"].some((x) => (html + scripts).includes(x)) && !/lami-files/.test(html + scripts));

  await go(d, `/posts/${post}`); await d.keyboard.press("Tab"); check("the keyboard can reach the page", await d.evaluate(() => document.activeElement !== document.body));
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
