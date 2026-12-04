// Lingo voice test: talk to Lingo through your Mac's microphone, as if she phoned you
// after a lead form. Gemini Live (speech in, speech out). Nothing is saved anywhere:
// orders and call results are only printed in this terminal.
//
//   npm run lingo:voice      then open http://127.0.0.1:5690
//
// Needs GEMINI_API_KEY in your shell or in .env.local (repo root or apps/panels).
// This server only listens on 127.0.0.1, and hands the key only to its own page.

import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { callPrompt, TOOLS } from "./persona.mjs";
import { callLines, saverPrompt, saverTools } from "./saver.mjs";
import { recordedLines, recordedPrompt, recordedTools } from "./recorded.mjs";
import { ensureClips, readClip } from "./clips.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const PORT = Number(process.env.LINGO_VOICE_PORT || 5690);
const API = "https://generativelanguage.googleapis.com/v1beta";

function envKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  for (const f of [join(root, ".env.local"), join(root, "apps/panels/.env.local"), join(root, "n8n/lingo-feeder/.env")]) {
    if (!existsSync(f)) continue;
    const m = readFileSync(f, "utf8").match(/^\s*(?:export\s+)?GEMINI_API_KEY\s*=\s*["']?([^"'\s#]+)/m);
    if (m) return m[1];
  }
  return "";
}

const KEY = envKey();
const products = JSON.parse(readFileSync(join(here, "products.json"), "utf8"));
const money = (n) => `Rs. ${Number(n).toLocaleString("en-LK")}`;

/** Live-capable models for this key, native-audio ones first. */
let modelCache = null;
async function liveModels() {
  if (modelCache) return modelCache;
  const out = [];
  let page = "";
  for (let i = 0; i < 10; i++) {
    const r = await fetch(`${API}/models?pageSize=200${page ? `&pageToken=${page}` : ""}`, { headers: { "x-goog-api-key": KEY } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j?.error?.message || `Google said ${r.status}`);
    for (const m of j.models || []) {
      const id = m.name.replace(/^models\//, "");
      if (/robotics|translate|transcribe/.test(id)) continue; // live, but not for conversations
      if ((m.supportedGenerationMethods || []).includes("bidiGenerateContent")) out.push({ id: m.name.replace(/^models\//, ""), label: m.displayName || m.name });
    }
    if (!(page = j.nextPageToken)) break;
  }
  // Newest fast live models first; 2.5 (slower, can't be told to speak Sinhala, retiring) and extended thinking last.
  const rank = (id) =>
    /^gemini-4[.\d]*-live$/.test(id) ? 0 : /^gemini-3\.8-live$/.test(id) ? 1 : /3\.\d.*flash-live/.test(id) ? 2 : /extended-thinking/.test(id) ? 4 : /2\.5/.test(id) ? 5 : 3;
  out.sort((a, b) => rank(a.id) - rank(b.id) || b.id.localeCompare(a.id));
  return (modelCache = out);
}

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

async function readJson(req) {
  let s = "";
  for await (const c of req) {
    s += c;
    if (s.length > 100_000) throw new Error("too big");
  }
  return s ? JSON.parse(s) : {};
}

const line = (s = "") => console.log(s);

const server = createServer(async (req, res) => {
  // Only our own page on this machine: blocks other websites (and DNS rebinding) from reading the key.
  const host = req.headers.host || "";
  if (host !== `127.0.0.1:${PORT}` && host !== `localhost:${PORT}`) return send(res, 403, { error: "local only" });
  const origin = req.headers.origin;
  if (origin && origin !== `http://${host}`) return send(res, 403, { error: "local only" });

  const url = new URL(req.url, `http://${host}`);
  try {
    if (req.method === "GET" && url.pathname === "/") {
      return send(res, 200, readFileSync(join(here, "index.html"), "utf8"), "text/html; charset=utf-8");
    }

    if (req.method === "GET" && url.pathname === "/config") {
      if (!KEY) return send(res, 200, { error: "No GEMINI_API_KEY found. Add a line GEMINI_API_KEY=... to the .env.local file at the repo root, then restart: npm run lingo:voice" });
      let models = [];
      let modelError = "";
      try {
        models = await liveModels();
      } catch (e) {
        modelError = String(e.message || e);
      }
      return send(res, 200, { key: KEY, models, modelError, products: products.map(({ product_id, name, price }) => ({ product_id, name, price })) });
    }

    if (req.method === "POST" && url.pathname === "/prompt") {
      const b = await readJson(req);
      const product = products.find((p) => p.product_id === Number(b.product_id)) || products[0];
      const who = {
        shop: String(b.shop || "Ayora").slice(0, 60),
        customer: String(b.customer || "").slice(0, 60),
        phone: String(b.phone || "").replace(/[^\d+]/g, "").slice(0, 15),
        product,
        others: products.filter((p) => p.product_id !== product.product_id),
        discloseAi: b.discloseAi !== false,
      };
      const mode = ["saver", "recorded"].includes(b.mode) ? b.mode : "full";
      line(`\n──── New test call · ${product.name} · ${mode === "full" ? "full live voice" : `${mode} mode`} · ${new Date().toLocaleTimeString()} ────`);
      if (mode === "full") return send(res, 200, { prompt: callPrompt(who), tools: TOOLS });
      const model = String(b.model || "gemini-4-live").replace(/[^\w.-]/g, "");
      const voice = String(b.voice || "Kore").replace(/[^\w]/g, "");
      const lines = mode === "recorded" ? recordedLines(who) : callLines(who);
      const clips = await ensureClips({ key: KEY, model, voice, lines, log: line });
      if (mode === "recorded") return send(res, 200, { prompt: recordedPrompt({ ...who, lines }), tools: recordedTools(lines), clips });
      return send(res, 200, { prompt: saverPrompt({ ...who, lines }), tools: saverTools(lines), clips });
    }

    if (req.method === "GET" && url.pathname === "/clip") {
      const pcm = readClip(url.searchParams.get("k") || "");
      if (!pcm) return send(res, 404, { error: "no such clip" });
      res.writeHead(200, { "content-type": "application/octet-stream", "cache-control": "no-store" });
      return res.end(pcm);
    }

    if (req.method === "POST" && url.pathname === "/order") {
      const o = await readJson(req);
      const p = products.find((x) => x.product_id === Number(o.product_id));
      const qty = Math.trunc(Number(o.quantity));
      if (!p) return send(res, 200, { ok: false, error: `No product with id ${o.product_id}. Use one of: ${products.map((x) => x.product_id).join(", ")}.` });
      if (!(qty >= 1 && qty <= 20)) return send(res, 200, { ok: false, error: "Quantity must be between 1 and 20. Ask the customer again." });
      const phone = String(o.phone || "").replace(/\D/g, "");
      if (!/^0?7\d{8}$|^947\d{8}$|^0\d{9}$/.test(phone)) return send(res, 200, { ok: false, error: "That phone number doesn't look like a Sri Lankan number (10 digits, like 07XXXXXXXX). Ask for it again, digit by digit." });
      if (String(o.address || "").trim().length < 8) return send(res, 200, { ok: false, error: "The address is too short. Ask for the house number, road and town." });
      const total = p.price * qty + p.delivery_fee;
      const ref = `TEST-${Date.now().toString(36).slice(-5).toUpperCase()}`;
      line(`  ✅ ORDER ${ref} (test, not saved)`);
      line(`     ${p.name} × ${qty} = ${money(p.price * qty)} + delivery ${money(p.delivery_fee)} = ${money(total)}`);
      line(`     ${o.name} · ${o.address} · ${phone}${o.phone2 ? ` / ${o.phone2}` : ""}${o.note ? ` · note: ${o.note}` : ""}`);
      return send(res, 200, { ok: true, order_ref: ref, total: money(total), message: "Order saved. Thank them, say the courier will call before delivery, say goodbye, then end_call." });
    }

    if (req.method === "POST" && url.pathname === "/end") {
      const e = await readJson(req);
      line(`  ☎️  Call ended: ${e.outcome}${e.callback_time ? ` (call back: ${e.callback_time})` : ""} · ${e.seconds ?? "?"}s`);
      if (e.summary) line(`     ${e.summary}`);
      for (const st of Array.isArray(e.stats) ? e.stats : []) line(`     ${st}`);
      return send(res, 200, { ok: true });
    }

    send(res, 404, { error: "not found" });
  } catch (e) {
    send(res, 500, { error: String(e.message || e) });
  }
});

server.on("error", (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  console.error(`Port ${PORT} is busy: the voice test is probably already running in another terminal tab.`);
  console.error(`Stop that one (Ctrl+C in its tab) and run this again, or use another port: LINGO_VOICE_PORT=5691 npm run lingo:voice`);
  process.exit(1);
});

server.listen(PORT, "127.0.0.1", () => {
  line(`Lingo voice test → http://127.0.0.1:${PORT}`);
  line(KEY ? "Gemini key found. Use headphones so Lingo doesn't hear herself." : "⚠️  No GEMINI_API_KEY yet: add GEMINI_API_KEY=... to .env.local at the repo root, then restart.");
});
