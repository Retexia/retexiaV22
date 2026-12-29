// "Lami 3 - Think": one question from the website to kie (Gemini 3.6 Flash). n8n keeps the key, the website never sees it.
//   node scripts/build-lami-think.mjs <out folder>
// The address is a secret made here at random; it is written only to <out folder>/website-webhooks.json.
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { KIE_MODEL } from "./lami-kie-thinking.mjs";

const out = process.argv[2], file = `${out}/website-webhooks.json`;
const kept = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
const path = (kept.think ??= randomUUID());
writeFileSync(file, JSON.stringify(kept, null, 1));
const node = (name, type, typeVersion, x, parameters, more = {}) => ({ id: randomUUID(), name, type: `n8n-nodes-base.${type}`, typeVersion, position: [x, 300], parameters, ...more });

export const ASK = `// Only text questions, at most 60,000 letters.
const b = $input.first().json.body || {}, list = Array.isArray(b.messages) ? b.messages : [];
const messages = list.filter(m => ['system', 'user'].includes(m.role) && typeof m.content === 'string').map(m => ({ role: m.role, content: [{ type: 'text', text: m.content }] }));
if (!messages.length || JSON.stringify(messages).length > 60000) throw new Error('bad question');
return [{ json: { body: { model: '${KIE_MODEL}', stream: false, reasoning_effort: b.effort === 'high' ? 'high' : 'low', include_thoughts: false, messages } } }];`;
export const READ = `// kie says errors in a normal answer ({code, msg}), and tells what it cost (credits_consumed).
const r = $input.first().json, raw = r.data ?? r;
let o = raw; if (typeof raw === 'string') { try { o = JSON.parse(raw); } catch (e) { o = {}; } }
const said = o.choices?.[0]?.message?.content ?? '', text = Array.isArray(said) ? said.map(x => x.text || '').join('') : String(said);
const e = r.error || o.error || {}, problem = [o.code && Number(o.code) !== 200 ? o.code : '', o.msg || e.description || e.message || (typeof e === 'string' ? e : '')].join(' ').trim() || 'empty answer';
return [{ json: text.trim() ? { ok: true, text, credits: Number(o.credits_consumed) || 0 } : { ok: false, problem: problem.slice(0, 300), credits: Number(o.credits_consumed) || 0 } }];`;

const w = {
  name: "Lami 3 - Think", active: false, pinData: {}, settings: { executionOrder: "v1", saveDataSuccessExecution: "none", saveDataErrorExecution: "all" },
  nodes: [
    node("Website asks", "webhook", 2, 0, { httpMethod: "POST", path, responseMode: "lastNode", options: {} }, { webhookId: path }),
    node("Question", "code", 2, 220, { jsCode: ASK }),
    node("Ask kie", "httpRequest", 4.2, 440, {
      method: "POST", url: `https://api.kie.ai/${KIE_MODEL}/v1/chat/completions`, authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
      sendBody: true, specifyBody: "json", jsonBody: "={{ JSON.stringify($json.body) }}", options: { timeout: 100000, response: { response: { responseFormat: "text" } } },
    }, { credentials: { httpHeaderAuth: { id: "dMRpKXLhxlzrpFer", name: "Lami kie key" } }, onError: "continueRegularOutput" }),
    node("Answer", "code", 2, 660, { jsCode: READ }),
  ],
  connections: { "Website asks": { main: [[{ node: "Question", type: "main", index: 0 }]] }, Question: { main: [[{ node: "Ask kie", type: "main", index: 0 }]] }, "Ask kie": { main: [[{ node: "Answer", type: "main", index: 0 }]] } },
};
writeFileSync(`${out}/Lami 3 - Think.json`, JSON.stringify(w, null, 1));
console.log("Saved: Lami 3 - Think.json");
