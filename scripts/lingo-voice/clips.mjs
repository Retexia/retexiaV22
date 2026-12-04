// Records Lingo's repeated lines once, with the same Gemini Live model and voice the call uses,
// and keeps them in ./clips (git-ignored). A line is recorded again only if its words, the
// voice or the model change. Audio is 24 kHz mono 16-bit PCM.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "clips");
const WS = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=";
const RATE = 24000;

export const clipKey = (model, voice, text) => createHash("sha1").update(`${model}|${voice}|${text}`).digest("hex").slice(0, 20);
export const clipPath = (k) => join(DIR, `${k}.pcm`);

export function readClip(k) {
  if (!/^[0-9a-f]{20}$/.test(k) || !existsSync(clipPath(k))) return null;
  return readFileSync(clipPath(k));
}

/** Cut silence at both ends, keeping a short margin so words aren't clipped. */
function trim(pcm) {
  const s = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length >> 1);
  const loud = (i) => Math.abs(s[i]) > 400;
  let a = 0, b = s.length - 1;
  while (a < s.length && !loud(a)) a++;
  while (b > a && !loud(b)) b--;
  a = Math.max(0, a - RATE * 0.06);
  b = Math.min(s.length, b + RATE * 0.12);
  return Buffer.from(s.slice(a, b).buffer);
}

function record(key, model, voice, text) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS + encodeURIComponent(key));
    ws.binaryType = "arraybuffer";
    const chunks = [];
    let tokens = 0;
    const timer = setTimeout(() => { ws.close(); reject(new Error("timed out")); }, 45000);
    ws.onopen = () => ws.send(JSON.stringify({ setup: {
      model: `models/${model}`,
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } }, ...(/2\.5/.test(model) ? {} : { languageCode: "si" }) } },
      systemInstruction: { parts: [{ text: "You are Lingo, a friendly young Sri Lankan woman, recording lines for phone calls. Say the user's text exactly, word for word, in warm, natural spoken Sinhala with a Sri Lankan accent, at a relaxed phone-call pace. Add nothing before or after it, and don't answer it." }] },
    } }));
    ws.onmessage = (e) => {
      const m = JSON.parse(typeof e.data === "string" ? e.data : new TextDecoder().decode(e.data));
      if (m.setupComplete) {
        ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: `Say exactly:\n${text}` }] }], turnComplete: true } }));
      }
      for (const p of m.serverContent?.modelTurn?.parts || []) if (p.inlineData?.data) chunks.push(Buffer.from(p.inlineData.data, "base64"));
      if (m.usageMetadata) tokens += (m.usageMetadata.responseTokenCount || 0);
      if (m.serverContent?.turnComplete) {
        clearTimeout(timer);
        ws.close();
        resolve({ pcm: trim(Buffer.concat(chunks)), tokens });
      }
    };
    ws.onclose = (e) => { clearTimeout(timer); if (!chunks.length) reject(new Error(e.reason || `closed ${e.code}`)); };
  });
}

/** Make sure every line has a recording; returns [{id, text, k, seconds}]. */
export async function ensureClips({ key, model, voice, lines, log = console.log }) {
  mkdirSync(DIR, { recursive: true });
  const out = lines.map((l) => ({ id: l.id, text: l.text, k: clipKey(model, voice, l.text) }));
  const missing = out.filter((c) => !existsSync(clipPath(c.k)));
  if (missing.length) log(`  🎙️  Recording ${missing.length} line${missing.length > 1 ? "s" : ""} in ${voice}'s voice (${model}), first time only…`);
  let tokens = 0;
  const queue = [...missing];
  await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
    for (let c; (c = queue.shift()); ) {
      let r;
      for (let attempt = 1; ; attempt++) {
        try { r = await record(key, model, voice, c.text); break; } catch (e) {
          if (attempt >= 2) throw new Error(`Couldn't record "${c.id}": ${e.message}`);
        }
      }
      writeFileSync(clipPath(c.k), r.pcm);
      tokens += r.tokens;
      log(`     ${c.id} (${(r.pcm.length / 2 / RATE).toFixed(1)} s)`);
    }
  }));
  if (missing.length) log(`     done · one-time cost ≈ $${((tokens * 12) / 1e6).toFixed(3)}`);
  for (const c of out) c.seconds = +(readFileSync(clipPath(c.k)).length / 2 / RATE).toFixed(1);
  return out;
}
