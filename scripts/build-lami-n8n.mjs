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
  openai: { id: "cMxYC6mCkl35yJv1", name: "OpenAI API key" },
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
    ["Be strict. Do not be polite.", "The ad is for the business \"${p.business}\". Its name, the product name, price, phone number, order words and delivery line come from the owner. Never ask to remove them, and never call them invented. Props, ingredients, people, drawings, shapes, patterns, steam, tags, labels, a price tag, and small order, phone and delivery icons belong to the chosen design: never call them invented and never ask to remove them.\nBe strict. Do not be polite."],
  ],
  "Ask for a repair": [
    // The rare second picture is made bigger, so small letters come out right.
    ["  return [{ json: { body } }];", "  if (body.input?.resolution) body.input.resolution = '2K';\n  return [{ json: { body } }];"],
    ["{ ...plan.body.input, prompt: text }", "{ ...plan.body.input, prompt: text, resolution: '2K' }"],
  ],
  "Judge the picture": [
    ["  wrong = plan.lines.filter(l => !all.includes(norm(l.text))).map(l => l.text);", "  // A small vowel sign is easy to misread, so a line is wrong only when both readings say so.\n  const again = (c.text_again || []).map(norm).join('');\n  wrong = plan.lines.filter(l => !all.includes(norm(l.text)) && !again.includes(norm(l.text))).map(l => l.text);\n  const misread = plan.lines.some(l => !all.includes(norm(l.text)) && again.includes(norm(l.text)));"],
    ["  if (!wrong.length) extra =", "  if (!wrong.length && !misread) extra ="],
    ["let wrong = [], extra = [],", "let wrong = [], extra = [], invented = [],"],
    ["  score = Number(c.score) || 0;", "  invented = (c.invented || []).map(String).map(x => x.trim()).filter(x => x && !/^(none|nothing|no)\\b/i.test(x)).slice(0, 4);\n  score = Number(c.score) || 0;"],
    ["    ...(c.overlap ? ['Some words are covered", "    ...invented.map(t => `Remove this, nobody gave it: ${t}`),\n    ...(c.overlap ? ['Some words are covered"],
    ["const good = checked && !wrong.length && !extra.length &&", "const why = !checked ? ['unchecked'] : [wrong.length && 'words', (extra.length || invented.length) && 'invented', c.product_same === false && 'product', c.overlap && 'covered', c.strange_use && 'strange', c.fake_look && 'look', (score < Number(set.min_score) || stop < Number(set.min_stop)) && 'weak'].filter(Boolean);\nconst good = checked && !wrong.length && !extra.length && !invented.length &&"],
    ["attempt, good, checked,", "attempt, good, checked, why,"],
    // A second picture costs as much as the first. In the first three posts that were drawn twice, the first picture was
    // kept every time: the check had misread correct brush letters and disliked leaves and icons the design asks for.
    // So Lami draws again by himself only when the post can't be used: a wrong phone number or price, another product,
    // or most of the words broken. Everything else is shown to the owner, who can tap "Change it".
    ["const best = past &&", "const form = $('Read the form').first().json, must = [form.phone, form.price].filter(Boolean).map(norm);\nconst broken = checked && (c.product_same === false || wrong.some(t => must.includes(norm(t))) || wrong.length >= Math.max(3, Math.ceil(plan.lines.length / 2)));\nconst best = past &&"],
    ["done: good || !checked ||", "done: good || !checked || !broken ||"],
    // On 1 January the check asked to take the shop's own name away, and the repair did it.
    ["(c.problems || []).map(String).filter(Boolean)", "(c.problems || []).map(String).filter(x => x && !(/\\b(remove|delete|hide|drop|take out)\\b/i.test(x) && [...plan.lines.map(l => l.text), $('Read the form').first().json.business].some(l => norm(l).length > 2 && norm(x).includes(norm(l)))))"],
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

/**
 * The nine detailed designs (lami-designs.mjs). When the shop picked one, OpenAI writes the words for its places and the
 * picture is drawn from its recipe. If OpenAI can't answer, the same question goes to kie's Gemini. The rest stays the same.
 *
 *   Settings -> The picked design -> Think of 6 ideas -> Words by OpenAI? -> Ask OpenAI -> Write the words -> Words: answer -> OpenAI answered? -> Plan the poster
 *                                                             \-> Use kie? Choose the best idea (as before) <--------------------- no --/
 */
function designs(w, { node, iff, link }) {
  const find = (name) => w.nodes.find((n) => n.name === name);
  const edit = (name, from, to) => {
    const p = find(name).parameters;
    if (p.jsCode.split(from).length !== 2) throw new Error(`"${name}" changed: cannot find "${from.slice(0, 50)}" exactly once`);
    p.jsCode = p.jsCode.replace(from, () => to);
  };
  const setting = (name, value) => find("Settings").parameters.assignments.assignments.push({ id: randomUUID(), name, value, type: typeof value === "number" ? "number" : "string" });
  setting("design_words", "openai"); // or "kie": about 1 rupee less for every post, but ordinary ideas
  setting("openai_text_model", "gpt-6.1-terra"); // as good as gpt-6.2-sol side by side, for half the price; gpt-6-luna was weaker and misspelled
  setting("openai_usd_in", 1); setting("openai_usd_out", 5); // dollars for a million tokens

  edit("Read the form", "style: s(j['Design style']),", "style: s(j['Design style']), more: j['More'] && typeof j['More'] === 'object' ? j['More'] : {},");
  const source = readFileSync(new URL("./lami-designs.mjs", import.meta.url), "utf8").replace(/^export /gm, "");
  const [x, y] = find("Think of 6 ideas").position;
  const picked = node("The picked design", "code", 2, [x - 110, y - 480], {
    jsCode: `${source}
// ---- the box
const p = $('Read the form').first().json;
const past = (($getWorkflowStaticData('global').memory || {})[p.business.toLowerCase()] || []).slice(-10);
return [{ json: recipe(p, past) }];`,
  });
  edit("Think of 6 ideas", "const p = $('Read the form').first().json;", `const p = $('Read the form').first().json;
const design = $('The picked design').first().json;
if (design.on) return [{ json: { styleName: design.name, styleRule: design.rule, level: 'high', looks: {},
  body: { contents: [{ role: 'user', parts: [{ text: design.ask }, { inlineData: { mimeType: p.product.mime_type, data: p.product.data } }] }], generationConfig: { responseMimeType: 'application/json', temperature: 1 } } } }];`);
  const use = iff("Words by OpenAI?", [x + 110, y - 480], "={{ $('The picked design').first().json.on === true && $('Settings').first().json.design_words === 'openai' }}");
  const ask = node("Ask OpenAI", "code", 2, [x + 330, y - 480], {
    jsCode: `const [q, photo] = $input.first().json.body.contents[0].parts;
return [{ json: { body: { model: $('Settings').first().json.openai_text_model, reasoning: { effort: 'low' }, store: false, prompt_cache_options: { mode: 'explicit' }, // every question is new: no fee for keeping it
  text: { format: $('The picked design').first().json.form ? { type: 'json_schema', name: 'post', strict: true, schema: $('The picked design').first().json.form } : { type: 'json_object' } },
  input: [{ role: 'user', content: [{ type: 'input_text', text: q.text }, { type: 'input_image', image_url: \`data:\${photo.inlineData.mimeType};base64,\${photo.inlineData.data}\`, detail: 'low' }] }] } } }];`,
  });
  const write = node("Write the words", "httpRequest", 4.2, [x + 550, y - 480], {
    method: "POST", url: "https://api.openai.com/v1/responses", authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
    sendBody: true, specifyBody: "json", jsonBody: "={{ JSON.stringify($json.body) }}", options: { timeout: 170000 },
  }, { credentials: auth("openai"), onError: "continueRegularOutput", retryOnFail: true, maxTries: 2, waitBetweenTries: 5000 });
  const answer = node("Words: answer", "code", 2, [x + 770, y - 480], {
    jsCode: `// OpenAI's answer in the shape the next box knows, and what it cost.
const r = $input.first().json, set = $('Settings').first().json;
const text = (Array.isArray(r.output) ? r.output : []).flatMap(o => o.content || []).map(c => c.text || '').join('');
const usd = ((Number(r.usage?.input_tokens) || 0) * Number(set.openai_usd_in) + (Number(r.usage?.input_tokens_details?.cache_write_tokens) || 0) * Number(set.openai_usd_in) / 4 + (Number(r.usage?.output_tokens) || 0) * Number(set.openai_usd_out)) / 1e6;
let ok = false; try { ok = !!JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)).texts; } catch (e) { ok = false; }
if (ok) return [{ json: { ok, usd, candidates: [{ content: { parts: [{ text }] } }] } }];
return [{ json: { ok, usd, why: JSON.stringify(r.error || r.message || 'no words').slice(0, 300), body: $('Think of 6 ideas').first().json.body } }];`,
  });
  const did = iff("OpenAI answered?", [x + 990, y - 480], "={{ $json.ok === true }}");
  w.nodes.push(picked, use, ask, write, answer, did);

  const after = w.connections["Settings"].main[0];
  if (after.length !== 1 || after[0].node !== "Think of 6 ideas") throw new Error("Settings leads somewhere else now");
  after[0].node = picked.name;
  link(picked.name, "Think of 6 ideas");
  const next = w.connections["Think of 6 ideas"].main[0][0].node;
  w.connections["Think of 6 ideas"].main[0][0].node = use.name;
  link(use.name, ask.name, 0); link(use.name, next, 1);
  link(ask.name, write.name); link(write.name, answer.name); link(answer.name, did.name);
  link(did.name, "Plan the poster", 0); link(did.name, next, 1);

  // The words go into the recipe. The order for the picture maker is built by the box's own lines, copied here.
  const plan = find("Plan the poster").parameters.jsCode;
  const from = plan.indexOf("const url = x => `data:"), to = plan.indexOf("const total = x =>");
  if (from < 0 || to < from) throw new Error('"Plan the poster" changed: the picture order is not where it was');
  edit("Plan the poster", "if (!w.best || !(w.best.headline || p.headline) || !w.best.picture) {", `const design = $('The picked design').first().json;
if (design.on && w.texts && (p.headline || w.texts.headline)) {
  const clean = v => String(v ?? '').split('\\n').map(x => x.replace(/\\s+/g, ' ').trim()).filter(Boolean).join('\\n');
  if (p.headline) w.texts.headline = p.headline;
  const lines = design.order.flatMap(k => (Array.isArray(w.texts[k]) ? w.texts[k] : [w.texts[k]]).map(clean).filter(Boolean).map(text => ({ role: design.places[k] || k, text, loose: true })))
    .concat(design.fixed.map(([text, role]) => ({ role, text, loose: true }))).filter((x, i, a) => a.findIndex(y => y.text === x.text) === i);
  // Safety net: a way to order that the owner never gave is replaced with the phone number.
  const apps = /whats\\s*app|messenger|inbox|වට්ස්|ඉන්බොක්ස්/i, told = JSON.stringify([p.facts, p.rules, p.more]);
  const caption = String(w.caption || '').trim().split('\\n').map(l => apps.test(l) && !apps.test(told) ? (p.phone ? 'Order කරන්න කෝල් කරන්න: ' + p.phone : '') : l).join('\\n').replace(/\\n{3,}/g, '\\n\\n').trim();
  // A look of the art director: the one Lami picked, with his own idea, scene and layout in it.
  const key = design.looks ? (design.looks[String(w.pick || '').trim()] ? String(w.pick).trim() : Object.keys(design.looks)[0]) : '', look = key ? design.looks[key] : null, a = w.art || {};
  const c = w.colours || {}, hex = (v, or) => /^#[0-9a-f]{6}$/i.test(v || '') ? v : or;
  const photo = design.photos[String(w.photo || '').toLowerCase().trim()] || design.photos.product;
  const fill = { main: hex(c.main, '#005de0'), dark: hex(c.dark, '#0b1f4d'), accent: hex(c.accent, '#ffc83d'), hero: clean(w.hero), photo, idea: clean(a.idea), scene: clean(a.scene), layout: clean(a.layout), detail: clean(a.detail), texts: lines.map((x, i) => \`\${i + 1}. "\${x.text}" (\${x.role})\`).join('\\n') };
  const prompt = (look ? look.art : design.art).replace(/«(\\w+)»/g, (_, k) => fill[k]);
  const photos = [p.product, p.logo].filter(Boolean);
  ${plan.slice(from, to).trim().replaceAll("\n", "\n  ")}
  return [{ json: { ok: true, lines, prompt, otherPrompt: prompt, way: key || design.name, shot: clean(w.hero).slice(0, 200), otherShot: '', styleName: look ? look.name : design.name, styleRule: look ? look.rule + clean(a.idea) : design.rule,
    look: look ? { world: key, scene: clean(a.scene).slice(0, 420), layout: clean(a.layout).slice(0, 420), colours: [fill.main, fill.dark, fill.accent], letters: look.letters, strip: look.strip, price: look.price, name: look.name_at, tone: look.tone, idea: String(w.way || '').trim().slice(0, 30), brand: look.brand } : null, picture: clean(w.hero), headline: clean(w.texts.headline).replace(/\\n/g, ' '),
    caption, insight: '', hashtags: (Array.isArray(w.hashtags) ? w.hashtags : []).map(h => '#' + String(h).replace(/^#+/, '').replace(/\\s+/g, '')).filter(h => h.length > 1).slice(0, 6),
    ideas: (Array.isArray(w.other_headlines) ? w.other_headlines : Array.isArray(w.ideas) ? w.ideas.map(x => x?.headline) : []).map(clean).filter(Boolean).slice(0, 4).map(h => ({ headline: h, picture: '' })),
    body: body(prompt), otherBody: body(prompt) } }];
}
if (!w.best || !(w.best.headline || p.headline) || !w.best.picture) {`);

  // The checker judges the look that was really drawn.
  edit("Get the picture", "${$('Think of 6 ideas').first().json.styleName}. ${$('Think of 6 ideas').first().json.styleRule}", "${$('Plan the poster').first().json.styleName || $('Think of 6 ideas').first().json.styleName}. ${$('Plan the poster').first().json.styleRule || $('Think of 6 ideas').first().json.styleRule}");
  edit("Get the picture", "2. product_same: true only if the product's shape, colours and label match image 2.", "2. product_same: true only if the product's shape, colours and label match image 2. If image 2 shows a person, true only if it is clearly the same person. If it shows food, true if it is the same dish.");
  // Words in cards, lists and tapes are read back in another order, so in a design every word is looked for by itself.
  edit("Judge the picture", "  wrong = plan.lines.filter(l => !all.includes(norm(l.text)) && !again.includes(norm(l.text))).map(l => l.text);", `  const there = (l, text) => text.includes(norm(l.text)) || (l.loose && l.text.split(/\\s+/).map(norm).every(x => text.includes(x)));
  wrong = plan.lines.filter(l => !there(l, all) && !there(l, again)).map(l => l.text);`);
  edit("Judge the picture", "const misread = plan.lines.some(l => !all.includes(norm(l.text)) && again.includes(norm(l.text)));", "const misread = plan.lines.some(l => !there(l, all) && there(l, again));");
  edit("Judge the picture", "  rest = rest.split(norm($('Read the form')", `  for (const x of plan.lines.filter(l => l.loose).flatMap(l => l.text.split(/\\s+/)).map(norm).filter(x => x.length > 1).sort((a, b) => b.length - a.length)) rest = rest.split(x).join('|');
  rest = rest.split(norm($('Read the form')`);
  edit("Question: Check the picture", "get('Question: Choose the best idea', x => x.links[0]) || ''", "get('Question: Choose the best idea', x => x.links[0]) || (() => { try { return $('kie: make the order').first(0, 0).json.urls[0]; } catch (e) { return ''; } })() || ''");
}

/**
 * Who draws the picture. Muse Image 2.0 on kie draws it first (1 credit, 2K). Nano Banana 3 on kie is the backup (4 credits):
 * when Muse can't make the picture, and for the rare repair of a picture that can't be used. The order is written once, for
 * Nano Banana 3, and put into Muse's words in "kie: make the order". To go back: set kie_picture_model to "nano-banana-3".
 *
 *   kie: did it work? -- no --> kie: other maker -> Is there another maker? -- yes --> kie: start
 *                                                                          \-- no --> Get the picture (as before)
 */
function makers(w, { node, iff, link }) {
  const find = (name) => w.nodes.find((n) => n.name === name);
  // Muse drew a small logo for a shop that has none: the check looks for that too.
  const check = find("Get the picture").parameters, badge = "a QR code, badge, award or stars, and words";
  if (check.jsCode.split(badge).length !== 2) throw new Error('"Get the picture" changed');
  check.jsCode = check.jsCode.replace(badge, () => "a QR code, badge, award or stars, ${p.logo ? '' : 'a logo, symbol or emblem next to the business name (this business has no logo), '}and words");
  for (const [name, value] of [["kie_picture_model", "muse/image-2-0"], ["kie_backup_model", "nano-banana-3"]]) find("Settings").parameters.assignments.assignments.push({ id: randomUUID(), name, value, type: "string" });

  const order = find("kie: make the order").parameters, last = "return [{ json: { ok: true, urls, body: { ...order, input: { ...order.input, image_input: urls } } } }];";
  if (order.jsCode.split(last).length !== 2) throw new Error('"kie: make the order" changed');
  order.jsCode = order.jsCode.replace(last, () => `const set = $('Settings').first().json, form = $('Read the form').first().json, plan = $('Plan the poster').first().json;
const nano = { ...order, model: set.kie_backup_model, input: { ...order.input, image_input: urls } };
// The first picture is drawn by Muse. A repair stays with the backup.
if ($runIndex > 0 || !/^muse\\//.test(set.kie_picture_model)) return [{ json: { ok: true, urls, body: $runIndex > 0 ? nano : { ...nano, model: set.kie_picture_model } } }];
// Muse calls the photos @Image1, @Image2. It likes to add a logo, and to mix up Sinhala signs that look alike.
const letters = String(plan.headline || '').split(/\\s+/).filter(x => /[\\u0D80-\\u0DFF]/.test(x)).map(x => \`\${x} = \${(x.match(/[^\\p{M}\\u200D](?:\\p{M}|\\u200D[^\\p{M}\\u200D]?)*/gu) || [x]).join(' + ')}\`);
const rules = [
  form.logo ? 'The logo is used exactly as it is in the given image: the same shape, the same words and its own colours, upright, never turned on its side. If the background is too dark for it, it sits on a small plain white area. Draw no other logo, symbol or emblem.' : form.business && \`"\${form.business}" is only a name. There is no logo. Write it in one plain typeface, and nothing else: no symbol, drawing, icon, emblem, frame, heart or swash next to it, around it or inside its letters.\`,
  'Show only the things that are named above. Add no other objects, tools, cups, books, papers or decorations.',
  letters.length && \`The Sinhala headline, sign by sign: \${letters.join('; ')}. \${/[ටමඩවචබධ][්ි]/.test(plan.headline) ? 'Two signs on top look alike but are not the same: in ට් it is a small open flag, in ටි it is a closed round curve. ' : ''}Draw each one as written. The plus signs are never printed.\`,
].filter(Boolean);
const prompt = \`\${order.input.prompt}\\n\\nLAST CHECK. These lines are for you, never print them:\\n\${rules.map(x => '- ' + x).join('\\n')}\`.replace(/\\b[Ii]mage (\\d+)\\b/g, (t, k) => Number(k) <= urls.length ? '@Image' + k : t);
return [{ json: { ok: true, urls, backup: nano, body: { model: set.kie_picture_model, input: { prompt, images: urls, aspect_ratio: order.input.aspect_ratio, resolution: '2K', output_format: 'jpeg' } } } }];`);

  const [x, y] = find("kie: did it work?").position;
  const other = node("kie: other maker", "code", 2, [x + 60, y + 260], {
    jsCode: `// The first maker could not make the picture (kie doesn't charge for that): ask the other one, once.
const was = $input.first().json; let order = {}; try { order = $('kie: make the order').last().json; } catch (e) { order = {}; }
const go = $runIndex === 0 && !!order.backup && !/credits are used up|did not accept the key/.test(was.problem || '');
return [{ json: go ? { go, body: order.backup, first_problem: was.problem || '' } : { ...was, go } }];`,
  });
  const has = iff("Is there another maker?", [x + 280, y + 260], "={{ $json.go === true }}");
  w.nodes.push(other, has);
  const no = w.connections["kie: did it work?"].main[1];
  if (no.length !== 1 || no[0].node !== "Get the picture") throw new Error('"kie: did it work?" leads somewhere else now');
  no[0].node = other.name;
  link(other.name, has.name); link(has.name, "kie: start", 0); link(has.name, "Get the picture", 1);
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
    if (n.name === "Settings") for (const a of n.parameters.assignments.assignments) {
      if (a.name === "max_tries") a.value = 2;
      if (kind === "post" && a.name === "google_size") a.value = "1K"; // 4 credits; 2K = 6, 4K = 9
    }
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
  const iff = (name, position, leftValue) => node(name, "if", 2.2, position, {
    conditions: { options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 }, combinator: "and", conditions: [{ id: randomUUID(), leftValue, rightValue: "", operator: { type: "boolean", operation: "true", singleValue: true } }] }, options: {},
  });
  if (kind === "post") designs(w, { node, iff, link });
  if (kind === "post") makers(w, { node, iff, link });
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
const openai_usd = sum(all('Words: answer').map(x => ({ credits: x.usd })));
const cost_lkr = Math.round((credits * 0.005 + openai_usd) * Number(set.rupees_per_usd || 333) * 100) / 100;
const path = String(saved.Key || saved.key || '').replace(/^lami-files\\//, '');
const ok = page.ok === true && !!path;
const problem = ok ? null : page.ok === true ? 'not_saved' : note || 'Something went wrong. Please try again.';
`;
  const result = node("Result for the website", "code", 2, [ex + 440, ey], {
    jsCode: common + (kind === "post"
      ? `const plan = one('Plan the poster') || {}, judge = one('Judge the picture'), best = judge ? judge.best : {};
return [{ json: { ok, path, problem, good: page.good === true, score: best.score, stop: best.stop, tries: page.tries || 0, credits, openai_usd, cost_lkr, words_by: (one('Words: answer') || {}).ok ? 'openai' : 'kie', headline: plan.headline || '', caption: page.caption || '',
  wrong: best.wrong || [], why: best.why || [], notes: judge ? judge.problems : [], ideas: (plan.ideas || []).map(x => x.headline), memory: plan.way || plan.headline ? { way: plan.way, shot: plan.shot, headline: plan.headline, ...(plan.look ? { look: plan.look } : {}) } : null,
  look: plan.look || (plan.way ? { world: plan.way } : null) } }];`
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
