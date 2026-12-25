// Lami's thinking and checking with kie (Gemini 3.6 Flash) instead of the free Google key.
// Used by build-lami-n8n.mjs for the two original workflows; the website copies are made from the result.
//
//   box before -> Use kie for …? -> [Photos -> Upload ->] Question -> THE BOX (kie) -> Answer -> Busy? -> box after
//                                 \-> Google: THE BOX (the old one, switched off) -------------------/
//
// kie wants links for photos and videos, says errors in a normal answer ({code, msg}), and tells what it cost
// (credits_consumed). "Answer" turns all of that into the shape Google used, so the next boxes stay the same.
import { randomUUID } from "node:crypto";

export const KIE_MODEL = "gemini-3-6-flash-openai";
export const ASKS = { post: ["Choose the best idea", "Check the picture"], video: ["Write the plan", "Watch the video"] };

const PHOTOS = `// kie reads photos from web links, so each photo goes to kie's own free storage first (deleted after 1 to 3 days).
const parts = $input.first().json.body.contents[0].parts, id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
return parts.filter(p => p.inlineData).map((p, i) => ({ json: { body: { base64Data: \`data:\${p.inlineData.mimeType};base64,\${p.inlineData.data}\`, uploadPath: 'lami', fileName: \`\${id}-t\${i}.\${{ 'image/png': 'png', 'image/webp': 'webp' }[p.inlineData.mimeType] || 'jpg'}\` } } }));`;

const question = (links) => `// Google's question in kie's words. Photos and videos go in as links; if a link is missing, the file itself goes in.
${links}
let i = 0;
const content = body.contents[0].parts.map(p => {
  if (!p.inlineData) return { type: 'text', text: p.text };
  const link = links[i++];
  return { type: 'image_url', image_url: { url: /^https:\\/\\//.test(link || '') ? link : \`data:\${p.inlineData.mimeType};base64,\${p.inlineData.data}\` } };
});
return [{ json: { links, body: { model: $('Settings').first().json.kie_text_model, stream: false, temperature: body.generationConfig?.temperature ?? 1, messages: [{ role: 'user', content }] } } }];`;

export const ANSWER = `// Turns kie's answer into the shape Google used, and keeps what it cost.
const r = $input.first().json, raw = r.data ?? r;
const read = s => { try { return JSON.parse(s); } catch (e) { return null; } };
let o = typeof raw === 'string' ? read(raw) : raw;
if (!o) { // it came in small pieces: join them
  o = { text: '' };
  for (const line of String(raw).split(/\\r?\\n/)) {
    const c = read(line.replace(/^data:\\s*/, '')); if (!c || typeof c !== 'object') continue;
    o.text += c.choices?.[0]?.delta?.content ?? c.choices?.[0]?.message?.content ?? '';
    for (const k of ['credits_consumed', 'usage', 'code', 'msg']) if (c[k] != null) o[k] = c[k];
  }
}
const credits = Number(o.credits_consumed) || 0, said = o.text ?? o.choices?.[0]?.message?.content ?? '';
const text = Array.isArray(said) ? said.map(x => x.text || '').join('') : String(said);
if (text.trim()) return [{ json: { candidates: [{ content: { parts: [{ text }] } }], credits, usage: o.usage } }];
// No words back: kie says why with "code" and "msg", or the line was broken. Code 0 = an empty answer.
const e = r.error || o.error || {}, msg = o.msg || e.description || e.message || (typeof e === 'string' ? e : '') || 'empty answer';
const code = Number(o.code && Number(o.code) !== 200 ? o.code : e.status || e.httpCode || e.statusCode || (String(msg).match(/\\b[45]\\d\\d\\b/) || [])[0]) || 0;
return [{ json: { error: { code, message: \`\${code || ''} \${msg}\`.trim().slice(0, 500) }, credits } }];`;

const BUSY = "={{ !!$json.error && $runIndex < ($json.error.message === 'empty answer' ? 2 : 6) && /\\b(408|429|433|455|500|501|502|503|504)\\b|high demand|overloaded|timeout|ECONN|socket|aborted|empty answer/i.test(JSON.stringify($json.error)) }}";

export function thinkWithKie(w, kind, kieCredential) {
  const find = (name) => w.nodes.find((n) => n.name === name) ?? fail(`no box called ${name}`);
  const fail = (m) => { throw new Error(`${w.name}: ${m}`); };
  const swap = (box, from, to) => {
    const n = find(box), code = n.parameters.jsCode;
    if (!code.includes(from)) fail(`${box} no longer says: ${from.slice(0, 60)}`);
    n.parameters.jsCode = code.replaceAll(from, to);
  };
  const box = (name, type, typeVersion, position, parameters, more = {}) => { const n = { id: randomUUID(), name, type: `n8n-nodes-base.${type}`, typeVersion, position, parameters, ...more }; w.nodes.push(n); return n; };
  const iff = (name, position, leftValue) => box(name, "if", 2.2, position, {
    conditions: { options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 }, combinator: "and", conditions: [{ id: randomUUID(), leftValue, rightValue: "", operator: { type: "boolean", operation: "true", singleValue: true } }] }, options: {},
  });
  const to = (...names) => names.map((node) => ({ node, type: "main", index: 0 }));
  const kie = (name, position, url, timeout, options = {}) => box(name, "httpRequest", 4.2, position, {
    method: "POST", url, authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
    sendHeaders: true, headerParameters: { parameters: [{ name: "Content-Type", value: "application/json" }] },
    sendBody: true, specifyBody: "json", jsonBody: "={{ JSON.stringify($json.body) }}", options: { timeout, ...options },
  }, { credentials: { httpHeaderAuth: kieCredential }, onError: "continueRegularOutput" });

  const settings = find("Settings").parameters.assignments.assignments;
  settings.unshift(
    { id: randomUUID(), name: "thinker", value: "kie", type: "string" },
    { id: randomUUID(), name: "kie_text_model", value: KIE_MODEL, type: "string" },
  );

  const [first, second] = ASKS[kind];
  for (const ask of [first, second]) {
    const old = find(ask), [x, y] = old.position, isFirst = ask === first;
    const before = Object.keys(w.connections).filter((k) => w.connections[k].main.some((o) => o?.some((c) => c.node === ask)));
    if (before.length !== 1) fail(`${ask}: expected one box before it, found ${before.join(", ")}`);
    const after = w.connections[ask].main[0].map((c) => c.node);

    // Make room: everything to the right moves right (for the second one only the main row, not the kie row below it).
    const columns = isFirst ? 6 : 4;
    for (const n of w.nodes) if (n !== old && n.position[0] >= x && (isFirst || n.position[1] < 640)) n.position = [n.position[0] + columns * 220, n.position[1]];
    const at = (column, down = 0) => [x + column * 220, y + down];

    const google = `Google: ${ask}`;
    Object.assign(old, { name: google, disabled: true, position: at(1, 240) });
    const names = { use: `Use kie? ${ask}`, photos: `Photos: ${ask}`, upload: `Upload: ${ask}`, question: `Question: ${ask}`, answer: `Answer: ${ask}`, busy: `Busy? ${ask}`, wait: `Wait: ${ask}`, again: `Again: ${ask}` };
    iff(names.use, at(0), "={{ $('Settings').first().json.thinker === 'kie' }}");
    if (isFirst) {
      box(names.photos, "code", 2, at(1), { jsCode: PHOTOS });
      Object.assign(kie(names.upload, at(2), "https://kieai.redpandaai.co/api/file-base64-upload", 120000), { retryOnFail: true, maxTries: 3, waitBetweenTries: 3000 });
    }
    const q = isFirst ? 3 : 1;
    box(names.question, "code", 2, at(q), {
      jsCode: question(isFirst
        ? `const body = $('${before[0]}').last().json.body, links = $input.all().map(x => x.json.data?.downloadUrl || x.json.data?.fileUrl || '');`
        : `const body = $input.first().json.body, set = $('Settings').first().json;
const get = (n, f) => { try { return f($(n).last().json); } catch (e) { return ''; } };
// The finished ${kind === "post" ? "picture" : "video"} is still on kie, and the product photo was sent there for the first question.
const links = [(set.${kind === "post" ? "picture_maker" : "maker"} === 'kie' && get('kie: read answer', x => x.url)) || '', get('Question: ${first}', x => x.links[${kind === "post" ? 0 : 1}]) || ''];`),
    });
    kie(ask, at(q + 1), "=https://api.kie.ai/{{ $('Settings').first().json.kie_text_model }}/v1/chat/completions", 240000, { response: { response: { responseFormat: "text" } } });
    box(names.answer, "code", 2, at(q + 2), { jsCode: ANSWER });
    // Busy for a minute: wait 20 s and ask the same question again, up to 6 times a run, before giving up.
    iff(names.busy, at(q + 3), BUSY);
    box(names.wait, "wait", 1.1, at(q + 3, 240), { amount: 20 }, { webhookId: randomUUID() });
    box(names.again, "code", 2, at(q + 2, 240), { jsCode: `return [{ json: $('${names.question}').last().json }];` });

    for (const o of w.connections[before[0]].main) for (const c of o ?? []) if (c.node === ask) c.node = names.use;
    w.connections[names.use] = { main: [to(isFirst ? names.photos : names.question), to(google)] };
    if (isFirst) { w.connections[names.photos] = { main: [to(names.upload)] }; w.connections[names.upload] = { main: [to(names.question)] }; }
    w.connections[names.question] = { main: [to(ask)] };
    w.connections[ask] = { main: [to(names.answer)] };
    w.connections[names.answer] = { main: [to(names.busy)] };
    w.connections[names.busy] = { main: [to(names.wait), to(...after)] };
    w.connections[names.wait] = { main: [to(names.again)] };
    w.connections[names.again] = { main: [to(ask)] };
    w.connections[google] = { main: [to(...after)] };
  }

  // The name in the two error sentences, and the thinking in the cost on the page. Nothing else changes in these boxes.
  const plan = kind === "post" ? "Plan the poster" : "Plan the first picture";
  swap(plan, "'Google says your credit", "(set.thinker === 'kie' ? 'kie' : 'Google') + ' says your credit");
  swap(plan, "'Google did not accept the key. Check the Google credential in n8n.", "(set.thinker === 'kie' ? 'kie' : 'Google') + ' did not accept the key. Check it in n8n.");
  const thinking = `let thought = 0;
for (const n of ${JSON.stringify([`Answer: ${first}`, `Answer: ${second}`]).replaceAll('"', "'")}) for (let i = 0; i < 40; i++) { try { thought += Number($(n).first(0, i).json.credits) || 0; } catch (e) { break; } }
`;
  if (kind === "post") {
    swap("Build the page", "const usd = rs.picture_maker", `${thinking}const usd = thought * Number(rs.usd_per_kie_credit) + (rs.picture_maker`);
    swap("Build the page", "[rs.picture_maker] || 0);\nconst cost", "[rs.picture_maker] || 0));\nconst cost");
    swap("Build the page", "(${credits} kie credits)", "(${Math.round((credits + thought) * 100) / 100} kie credits, thinking included)");
  } else {
    swap("Build the page", "if (!ready?.video) {", `${thinking}const thoughtUsd = thought * 0.005;\nif (!ready?.video) {`);
    swap("Build the page", "const spent = j.spentVideo ? price('picture') + videoUsd : j.spentPicture ? price('picture') : 0;", "const spent = thoughtUsd + (j.spentVideo ? price('picture') + videoUsd : j.spentPicture ? price('picture') : 0);");
    swap("Build the page", "rupees(price('picture') + videoUsd)", "rupees(price('picture') + videoUsd + thoughtUsd)");
  }

  // The yellow notes.
  const note = (name, from, text) => { const n = find(name); if (!from.test(n.parameters.content)) fail(`${name} changed`); n.parameters.content = n.parameters.content.replace(from, text); };
  if (kind === "post") {
    note("Note start", /Make two \*\*Header Auth\*\*[\s\S]*?(?=\n\nThe fal)/, "One **Header Auth** credential is enough:\n- **kie**: name `Authorization`, value: the word `Bearer`, one space, then your kie key. It is used in every **kie:** and **Upload:** box and in **Choose the best idea** and **Check the picture**.\n\nThe two **Google:** boxes are the old free helper. They are switched off. To go back: switch them on and set **thinker** to `google`.");
    note("Note settings", /\n\nFree Gemini may use[\s\S]*$/, "\n- **thinker**: `kie` thinks and checks with Gemini 3.6 Flash and kie credits. `google` is the backup.");
  } else {
    note("Note start", /Use the same two \*\*Header Auth\*\*[\s\S]*?(?=\n\nThe fal)/, "Use the same **kie** credential (`Authorization`) as Lami 1, in every **kie:** and **Upload:** box and in **Write the plan** and **Watch the video**.\n\nThe two **Google:** boxes are the old free helper. They are switched off. To go back: switch them on and set **thinker** to `google`.");
  }
  return w;
}
