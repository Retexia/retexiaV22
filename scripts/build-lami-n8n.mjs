// Gives the two Lami form workflows kie's thinking (lami-kie-thinking.mjs) and makes the website copies from them.
//   node scripts/build-lami-n8n.mjs "<Lami 1.json>" "<Lami 2.json>" <out folder>
// The boxes in the middle stay exactly as they are. Only the start (form -> secret webhook that takes one
// job from Supabase), the end (page -> save in Supabase) and small "Tell" boxes for the real step change.
// The webhook address is a secret: it is made here at random and written only to the out folder.
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { ASKS, thinkWithKie } from "./lami-kie-thinking.mjs";

const [, , file1, file2, out] = process.argv;
const SB = (process.env.LAMI_SUPABASE_URL || "https://axommwxevnfpljroejmc.supabase.co").replace(/\/+$/, "");
const CRED = {
  kie: { id: "dMRpKXLhxlzrpFer", name: "Lami kie key" },
  google: { id: "zYLJsAoiTNOFJ3Wf", name: "Lami Google key" },
  supabase: { id: "xvQ5StLBnNSq7MY2", name: "Supabase service key" },
};
// The same secret addresses again when the copies are rebuilt.
const kept = existsSync(`${out}/website-webhooks.json`) ? JSON.parse(readFileSync(`${out}/website-webhooks.json`, "utf8")) : {};
const auth = (c) => ({ httpHeaderAuth: CRED[c] });

// The website copy is stricter than the form: the two test posts of 25 December had a WhatsApp sign, words on the
// box and a button that nobody gave, and the check read correct Sinhala wrongly once.
const STRICT = {
  "Think of 6 ideas": [
    ["- Do not make fun of anyone's body", "- People order by the phone number only, exactly as given. Never mention WhatsApp, Messenger, a website, a shop, delivery or payment unless the true facts say so.\n- Do not make fun of anyone's body"],
  ],
  "Plan the poster": [
    ["Never redraw, clean up or rename the label.`", "Never redraw, clean up or rename the label. Keep every button, icon and part as in the photo. If a side of the product or its box is not in the photo, do not show that side and do not make up words for it.`"],
    ["with one small phone icon next to the number", "with one small plain telephone receiver icon next to the number, never the WhatsApp sign or any app logo"],
    ["Random wavy template shapes,", "App logos, QR codes, badges, awards, stars, ratings, random wavy template shapes,"],
  ],
  "Get the picture": [
    ["2. product_same:", "   text_again: now read the ad once more with fresh eyes, from the last line to the first, and copy every line again in the same way.\n2. product_same:"],
    ["8. problems:", "8. invented: list everything on the ad that is not real information: an app sign such as WhatsApp or Messenger, a QR code, badge, award or stars, and words, buttons or icons on the product or its box that are not on it in image 2. Empty if there is nothing.\n9. problems:"],
    ['{"text_seen":[""],', '{"text_seen":[""],"text_again":[""],"invented":[""],'],
  ],
  "Judge the picture": [
    ["  wrong = plan.lines.filter(l => !all.includes(norm(l.text))).map(l => l.text);", "  // A small vowel sign is easy to misread, so a line is wrong only when both readings say so.\n  const again = (c.text_again || []).map(norm).join('');\n  wrong = plan.lines.filter(l => !all.includes(norm(l.text)) && !again.includes(norm(l.text))).map(l => l.text);\n  const misread = plan.lines.some(l => !all.includes(norm(l.text)) && again.includes(norm(l.text)));"],
    ["  if (!wrong.length) extra =", "  if (!wrong.length && !misread) extra ="],
    ["let wrong = [], extra = [],", "let wrong = [], extra = [], invented = [],"],
    ["  score = Number(c.score) || 0;", "  invented = (c.invented || []).map(String).map(x => x.trim()).filter(x => x && !/^(none|nothing|no)\\b/i.test(x)).slice(0, 4);\n  score = Number(c.score) || 0;"],
    ["    ...(c.overlap ? ['Some words are covered", "    ...invented.map(t => `Remove this, nobody gave it: ${t}`),\n    ...(c.overlap ? ['Some words are covered"],
    ["const good = checked && !wrong.length && !extra.length &&", "const why = !checked ? ['unchecked'] : [wrong.length && 'words', (extra.length || invented.length) && 'invented', c.product_same === false && 'product', c.overlap && 'covered', c.strange_use && 'strange', c.fake_look && 'look', (score < Number(set.min_score) || stop < Number(set.min_stop)) && 'weak'].filter(Boolean);\nconst good = checked && !wrong.length && !extra.length && !invented.length &&"],
    ["attempt, good, checked,", "attempt, good, checked, why,"],
    ["- (extra.length ? 30 : 0)", "- (extra.length ? 30 : 0) - (invented.length ? 40 : 0)"],
  ],
};
function strict(w) {
  for (const [name, edits] of Object.entries(STRICT)) {
    const n = w.nodes.find((x) => x.name === name);
    for (const [from, to] of edits) {
      if (n.parameters.jsCode.split(from).length !== 2) throw new Error(`"${name}" changed: cannot find "${from.slice(0, 50)}" exactly once`);
      n.parameters.jsCode = n.parameters.jsCode.replace(from, () => to);
    }
  }
}

function build(file, kind) {
  const w = thinkWithKie(JSON.parse(readFileSync(file, "utf8")), kind, CRED.kie);
  const original = `${out}/${w.name} - v4 kie thinking.json`;
  writeFileSync(original, JSON.stringify(w, null, 1)); // the form version, for people

  if (kind === "post") strict(w);
  const start = w.nodes.find((n) => n.type.endsWith("formTrigger"));
  const end = w.nodes.find((n) => n.type === "n8n-nodes-base.form");
  const [sx, sy] = start.position;
  const [ex, ey] = end.position;
  const node = (name, type, typeVersion, position, parameters, more = {}) => ({ id: randomUUID(), name, type: `n8n-nodes-base.${type}`, typeVersion, position, parameters, ...more });
  const rpc = (name, fn, body, pos) =>
    node(name, "httpRequest", 4.2, pos, {
      method: "POST", url: `${SB}/rest/v1/rpc/${fn}`, authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
      // This project's API answers for another schema unless "public" is named.
      sendHeaders: true, headerParameters: { parameters: [{ name: "Content-Profile", value: "public" }] },
      sendBody: true, specifyBody: "json", jsonBody: body, options: { timeout: 20000 },
    }, { credentials: auth("supabase"), onError: "continueRegularOutput", retryOnFail: true, maxTries: 3, waitBetweenTries: 2000 });
  const link = (from, to, output = 0) => {
    const c = (w.connections[from] ??= { main: [] });
    while (c.main.length <= output) c.main.push([]);
    (c.main[output] ??= []).push({ node: to, type: "main", index: 0 });
  };

  for (const n of w.nodes) {
    if (n.type.endsWith("httpRequest") && n.parameters.genericAuthType === "httpHeaderAuth" && !n.disabled) n.credentials = auth(n.parameters.url.includes("googleapis") ? "google" : "kie");
    if (n.name === "Settings") for (const a of n.parameters.assignments.assignments) if (a.name === "max_tries") a.value = 2;
  }

  // ---- start
  const path = kept[kind] ?? randomUUID();
  const first = w.connections[start.name].main;
  delete w.connections[start.name];
  w.nodes = w.nodes.filter((n) => n !== start && n !== end);
  const hook = node("Website", "webhook", 2, [sx - 1100, sy], { httpMethod: "POST", path, responseMode: "onReceived", options: {} }, { webhookId: path });
  const claim = rpc("Take the job", "lami_claim", "={{ JSON.stringify({ p_job: $json.body.job }) }}", [sx - 880, sy]);
  claim.retryOnFail = false; // a job is given out once; never ask twice
  const isNew = node("Is it new?", "if", 2.2, [sx - 660, sy], {
    conditions: { options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 }, combinator: "and", conditions: [{ id: randomUUID(), leftValue: "={{ $json.ok === true }}", rightValue: "", operator: { type: "boolean", operation: "true", singleValue: true } }] }, options: {},
  });
  const list = node("Photos to get", "code", 2, [sx - 440, sy], { jsCode: "return $input.first().json.files.map(f => ({ json: f }));" });
  const get = node("Get the photos", "httpRequest", 4.2, [sx - 220, sy], {
    url: `=${SB}/storage/v1/object/lami-files/{{ $json.path }}`, authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
    options: { timeout: 60000, response: { response: { responseFormat: "file", outputPropertyName: "data" } } },
  }, { credentials: auth("supabase"), onError: "continueRegularOutput", retryOnFail: true, maxTries: 3, waitBetweenTries: 2000 });
  const seed = kind === "post"
    ? "store.memory = { [String(job.form['Business name']).toLowerCase()]: job.memory };\nstore.taste = {};"
    : "store.moves = job.memory.map(x => x.move).filter(Boolean);";
  const form = node(start.name, "code", 2, [sx, sy], {
    jsCode: `// The website's order, in the same shape as the form. The shop's own memory comes from Supabase.
const job = $('Take the job').first().json, names = $('Photos to get').all().map(x => x.json);
const store = $getWorkflowStaticData('global');
${seed}
const binary = {};
$input.all().forEach((x, i) => {
  const b = x.binary?.data; if (!b) return;
  const ext = names[i].path.split('.').pop().toLowerCase(), byName = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[ext];
  binary[names[i].name] = { ...b, mimeType: byName || b.mimeType };
});
return [{ json: job.form, binary }];`,
  });
  w.nodes.unshift(hook, claim, isNew, list, get, form);
  link(hook.name, claim.name); link(claim.name, isNew.name); link(isNew.name, list.name); link(list.name, get.name); link(get.name, form.name);
  w.connections[start.name] = { main: first };

  // ---- the real step, for the waiting page (placed above, so it runs first)
  const tell = (name, step, after) => {
    const at = w.nodes.find((n) => n.name === after);
    w.nodes.push(rpc(name, "lami_step", `={{ JSON.stringify({ p_job: $('Take the job').first().json.job, p_step: '${step}' }) }}`, [at.position[0] + 60, at.position[1] - 900]));
    const c = w.connections[after].main[0];
    c.unshift({ node: name, type: "main", index: 0 });
  };
  tell("Tell: drawing", "drawing", "kie: make the order");
  tell("Tell: checking", "checking", kind === "post" ? "Get the picture" : "Get the video ready");

  // ---- the end
  for (const c of Object.values(w.connections)) for (const o of c.main) if (o) for (let i = o.length - 1; i >= 0; i--) if (o[i].node === end.name) o.splice(i, 1);
  const what = kind === "post" ? "picture" : "video";
  const made = node("Is it made?", "if", 2.2, [ex, ey], {
    conditions: { options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 }, combinator: "and", conditions: [{ id: randomUUID(), leftValue: "={{ $json.ok === true }}", rightValue: "", operator: { type: "boolean", operation: "true", singleValue: true } }] }, options: {},
  });
  const save = node("Save the file", "httpRequest", 4.2, [ex + 220, ey - 100], {
    method: "POST", url: `=${SB}/storage/v1/object/lami-files/{{ $('Take the job').first().json.save_to }}.{{ $binary.${what}.fileExtension || $binary.${what}.fileName.split('.').pop() }}`,
    authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth", sendHeaders: true,
    headerParameters: { parameters: [{ name: "x-upsert", value: "true" }, { name: "Content-Type", value: `={{ $binary.${what}.mimeType }}` }] },
    sendBody: true, contentType: "binaryData", inputDataFieldName: what, options: { timeout: 120000 },
  }, { credentials: auth("supabase"), onError: "continueRegularOutput", retryOnFail: true, maxTries: 3, waitBetweenTries: 3000 });
  const common = `// Everything Lami's website needs to know about this order.
const page = $('Build the page').first().json, saved = $input.first().json || {};
const all = n => { const r = []; for (let i = 0; i < 80; i++) { try { const x = $(n).all(0, i); if (!x.length) break; r.push(x[0].json); } catch (e) { break; } } return r; };
const one = n => { try { return $(n).last().json; } catch (e) { return null; } };
const plain = h => String(h || '').replace(/<br>/g, '\\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim();
const note = plain((String(page.html).match(/<div class="n bad">([\\s\\S]*?)<\\/div>/) || [])[1]);
const set = one('Settings') || {};
// What kie really took: every picture or video, and every time Lami thought or checked.
const sum = l => l.reduce((a, x) => a + (Number(x.credits) || 0), 0);
const credits = Math.round((sum(all('kie: read answer').filter(x => x.done)) + ${ASKS[kind].map((a) => `sum(all('Answer: ${a}'))`).join(" + ")}) * 100) / 100;
const cost_lkr = Math.round(credits * 0.005 * Number(set.rupees_per_usd || 333) * 100) / 100;
const path = String(saved.Key || saved.key || '').replace(/^lami-files\\//, '');
const ok = page.ok === true && !!path;
const problem = ok ? null : page.ok === true ? 'not_saved' : note || 'Something went wrong. Please try again.';
`;
  const result = node("Result for the website", "code", 2, [ex + 440, ey], {
    jsCode: common + (kind === "post"
      ? `const plan = one('Plan the poster') || {}, judge = one('Judge the picture'), best = judge ? judge.best : {};
return [{ json: { ok, path, problem, good: page.good === true, score: best.score, stop: best.stop, tries: page.tries || 0, credits, cost_lkr, headline: plan.headline || '', caption: page.caption || '',
  wrong: best.wrong || [], why: best.why || [], notes: judge ? judge.problems : [], ideas: (plan.ideas || []).map(x => x.headline), memory: plan.way || plan.headline ? { way: plan.way, shot: plan.shot, headline: plan.headline } : null } }];`
      : `const first = one('Plan the first picture') || {};
return [{ json: { ok, path, problem, good: page.good === true, score: page.score, stop: page.stop, tries: 1, credits, cost_lkr, caption: first.caption || '',
  notes: note.split('\\n').slice(1).filter(Boolean), move: page.move, memory: page.move ? { move: page.move } : null } }];`),
  });
  const done = rpc("Tell: finished", "lami_finish", "={{ JSON.stringify({ p_job: $('Take the job').first().json.job, p_result: $json }) }}", [ex + 660, ey]);
  done.maxTries = 5; done.waitBetweenTries = 5000;
  w.nodes.push(made, save, result, done);
  link("Build the page", made.name);
  link(made.name, save.name, 0); link(made.name, result.name, 1);
  link(save.name, result.name); link(result.name, done.name);

  w.name = kind === "post" ? "Lami 1 - Website" : "Lami 2 - Website";
  delete w.id; delete w.versionId; w.active = false; w.pinData = {};
  const target = `${out}/${w.name}.json`;
  writeFileSync(target, JSON.stringify(w, null, 1));
  return { name: w.name, target, path, original };
}

const made = [build(file1, "post"), build(file2, "video")];
writeFileSync(`${out}/website-webhooks.json`, JSON.stringify({ ...kept, post: made[0].path, video: made[1].path }, null, 1));
for (const m of made) console.log(m.name, "->", m.target, "\n  form version ->", m.original);
