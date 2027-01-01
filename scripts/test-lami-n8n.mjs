// Runs the built Lami workflows from start to end on this computer, with pretend answers from kie and Supabase.
// No network, no credits. The code inside the boxes is the real code.
//   node scripts/test-lami-n8n.mjs <folder with the built files> <a jpg, 9:16 for the video test>
import { readFileSync } from "node:fs";

const [, , dir, photo] = process.argv;
const jpg = readFileSync(photo);
const load = (f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
const AsyncFunction = (async () => {}).constructor;

/** A tiny n8n: enough for these boxes (code, if, set, http, wait), one item stream, runs counted per box. */
async function play(w, start, http, statics = {}) {
  const runs = {}, order = [], sent = [];
  const nodes = Object.fromEntries(w.nodes.map((n) => [n.name, n]));
  const $ = (name) => {
    if (!nodes[name]) throw new Error(`a box asks for "${name}", which does not exist`);
    const pick = (branch, run) => { const r = runs[name]; if (!r) throw new Error(`"${name}" has not run`); const x = r[run ?? r.length - 1]; if (!x) throw new Error("no such run"); return x[branch ?? 0] ?? []; };
    return { isExecuted: !!runs[name], first: (b, r) => pick(b, r)[0], last: (b, r) => pick(b, r).at(-1), all: (b, r) => pick(b, r) };
  };
  const value = (v, item, run) => {
    if (typeof v !== "string" || v[0] !== "=") return v;
    const go = (code) => new Function("$", "$json", "$binary", "$runIndex", `return (${code})`)($, item.json, item.binary ?? {}, run);
    const whole = v.match(/^=\{\{([\s\S]*)\}\}$/);
    if (whole && !whole[1].includes("{{")) return go(whole[1]);
    return v.slice(1).replace(/\{\{([\s\S]*?)\}\}/g, (_, c) => go(c));
  };
  const helpers = { getBinaryDataBuffer: async (i, k) => Buffer.from(helpers.items[i].binary[k].data, "base64"), prepareBinaryData: async (b, fileName, mimeType) => ({ data: b.toString("base64"), fileName, mimeType, fileExtension: fileName.split(".").pop() }) };
  const stack = [[start.name, start.items]];
  for (let steps = 0; stack.length; steps++) {
    if (steps > 400) throw new Error("it never stops");
    const [name, items] = stack.pop(), n = nodes[name], type = n.type.split(".").pop(), run = (runs[name] ??= []).length, p = n.parameters;
    let out;
    if (name === start.name) out = [items];
    else if (n.disabled || type === "wait") out = [items];
    else if (type === "code") {
      helpers.items = items;
      out = [await new AsyncFunction("$", "$input", "$json", "$runIndex", "$getWorkflowStaticData", p.jsCode).call({ helpers }, $, { first: () => items[0], last: () => items.at(-1), all: () => items }, items[0]?.json, run, () => statics)];
    } else if (type === "if") {
      out = [[], []];
      for (const it of items) out[value(p.conditions.conditions[0].leftValue, it, run) ? 0 : 1].push(it);
    } else if (type === "set") out = [items.map((it) => ({ json: Object.fromEntries(p.assignments.assignments.map((a) => [a.name, value(a.value, it, run)])) }))];
    else if (type === "httpRequest") {
      out = [[]];
      for (const it of items) {
        const body = p.jsonBody ? JSON.parse(value(p.jsonBody, it, run)) : undefined, url = value(p.url, it, run);
        sent.push({ name, url, body });
        out[0].push(http(name, { url, body, run, times: sent.filter((s) => s.name === name).length }));
      }
    } else if (type === "form") out = [items];
    else throw new Error(`unknown box type ${type}`);
    runs[name].push(out); order.push(name);
    const next = [];
    (w.connections[name]?.main ?? []).forEach((o, i) => { if (out[i]?.length) for (const c of o ?? []) next.push([c.node, out[i]]); });
    stack.push(...next.reverse());
  }
  return { $, runs, order, sent };
}

let good = 0, bad = 0;
const ok = (what, yes, more = "") => { yes ? good++ : bad++; console.log(`${yes ? "ok  " : "FAIL"} ${what}${yes ? "" : `  ${more}`}`); };
const said = (o, credits) => ({ json: { data: JSON.stringify({ choices: [{ message: { content: "```json\n" + JSON.stringify(o) + "\n```" } }], credits_consumed: credits }) } });
const pieces = (o, credits) => { const t = JSON.stringify(o); return { json: { data: [t.slice(0, 30), t.slice(30)].map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}`).join("\n\n") + `\n\ndata: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }], usage: {}, credits_consumed: credits })}\n\ndata: [DONE]\n` } }; };
const saysNo = (code, msg) => ({ json: { data: JSON.stringify({ code, msg, data: null }) } });
const file = () => ({ json: {}, binary: { data: { data: jpg.toString("base64"), mimeType: "image/jpeg" } } });
const LINK = "https://tempfile.example.co/made/";

const idea = { insight: "x", ideas: [{ way: "true_moment", look: "calm_space", headline: "අම්මේ!", picture: "a" }], best: { way: "true_moment", look: "calm_space", headline: "අම්මේ! ජූස්?", product_line: "අතේ ගෙනියන බ්ලෙන්ඩර් එක", cta: "දැන්ම ඕඩර් කරන්න", picture: "A blender.", feeling: "calm", lettering: "big", colours: ["#ffffff", "#000000", "#ff0000"] }, caption: "c", hashtags: ["#a"] };
const words = ["අම්මේ! ජූස්?", "අතේ ගෙනියන බ්ලෙන්ඩර් එක", "රු. 1,650", "දැන්ම ඕඩර් කරන්න", "0770570109", "Feeder"];
const judge = (more = {}) => ({ text_seen: words, product_same: true, overlap: false, fake_look: false, strange_use: false, score: 8, stop: 7, problems: [], ...more });
const motion = { poster_words: words, first_picture: "A table.", action: "It spins.", sound: "A beat.", caption: "බලන්න" };
const watch = { product_same: true, words_ok: true, strange_words: false, glitch: false, score: 8, stop: 8, voice: false, problems: [] };

// kie's and Supabase's pretend answers. `think` says what the two asking boxes get.
const world = (think, pictureCredits = 6, order) => (name, q) => {
  if (name in think) return think[name](q);
  if (name === "Take the job") return { json: order };
  if (name === "Get the photos") return file();
  if (/upload/i.test(name)) return { json: { success: true, code: 200, data: { downloadUrl: `https://tempfile.example.co/up/${q.body.fileName}` } } };
  if (name === "kie: start") return { json: { code: 200, data: { taskId: `t${q.times}` } } };
  if (name === "kie: ask") return { json: { code: 200, data: { state: "success", creditsConsumed: typeof pictureCredits === "function" ? pictureCredits(q) : pictureCredits, resultJson: JSON.stringify({ resultUrls: [`${LINK}${q.url.split("=").pop()}.jpg`] }) } } };
  if (/download/i.test(name)) return file();
  if (name === "Save the file") return { json: { Key: "lami-files/shop/post/job.jpg" } };
  return { json: {} };
};
const postForm = { "Business name": "Feeder", "Product or service": "Bottle type juice blender", Price: "1,650", "Phone number": "0770570109", "True facts about it": "USB", Language: "Sinhala", Size: "Post (4:5)", "Design style": "Clean and minimal" };
const post = { ok: true, job: "j1", kind: "post", form: postForm, files: [{ name: "Product_photo", path: "s/p.jpg" }], save_to: "shop/post/job", memory: [] };
const video = { ok: true, job: "j2", kind: "video", form: { Motion: "Paper cut", Length: "5 seconds", Quality: "Test (cheap, not sharp)", Energy: "Crazy", Music: "Party beat" }, files: [{ name: "Product_photo", path: "s/p.jpg" }, { name: "Finished_Lami_picture", path: "s/f.jpg" }], save_to: "shop/post/job2", memory: [] };
const web1 = load("Lami 1 - Website.json"), web2 = load("Lami 2 - Website.json");
const go = (w, order, think, credits) => play(w, { name: "Website", items: [{ json: { body: { job: order.job } } }] }, world(think, credits, order));
const result = (r) => r.sent.find((s) => s.name === "Tell: finished")?.body.p_result ?? {};
const [IDEA, CHECK] = ["Choose the best idea", "Check the picture"], [PLAN, WATCH] = ["Write the plan", "Watch the video"];

{
  const r = await go(web1, post, { [IDEA]: () => said(idea, 1.3), [CHECK]: () => said(judge(), 0.45) }), x = result(r);
  ok("post: finished and good", x.ok && x.good && x.tries === 1, JSON.stringify(x));
  ok("post: cost = picture + thinking", x.credits === 7.75 && x.cost_lkr === 12.9, JSON.stringify([x.credits, x.cost_lkr]));
  const [a] = r.sent.filter((s) => s.name === IDEA), [b] = r.sent.filter((s) => s.name === CHECK), pics = (s) => s.body.messages[0].content.filter((c) => c.type === "image_url").map((c) => c.image_url.url);
  ok("post: asks kie, in one piece", a.url === "https://api.kie.ai/gemini-3-6-flash-openai/v1/chat/completions" && a.body.stream === false && a.body.model === "gemini-3-6-flash-openai");
  ok("post: the idea sees the product photo as a link", pics(a).length === 1 && pics(a)[0].includes("/up/"), pics(a).join().slice(0, 200));
  ok("post: the check sees kie's own picture link, then the product link", pics(b)[0] === `${LINK}t1.jpg` && pics(b)[1] === pics(a)[0], pics(b).join().slice(0, 200));
  ok("post: nothing goes to Google", !r.sent.some((s) => /google/.test(s.url)));
}
{
  const r = await go(web1, post, { [IDEA]: () => pieces(idea, 1), [CHECK]: (q) => (q.times === 1 ? said(judge({ text_seen: words.filter((w) => w !== "0770570109") }), 0.5) : pieces(judge(), 0.5)) }), x = result(r);
  ok("post: small pieces are joined, a wrong phone number is repaired on try 2", x.ok && x.good && x.tries === 2 && x.credits === 14, JSON.stringify(x));
  const drawn = r.sent.filter((s) => s.name === "kie: start").map((s) => s.body.input.resolution);
  const orders = r.sent.filter((s) => s.name === "kie: start").map((s) => s.body);
  ok("post: Muse draws the first picture, Nano Banana 3 repairs it, both in 2K", drawn.join() === "2K,2K" && orders.map((o) => o.model).join() === "muse/image-2-0,nano-banana-3", JSON.stringify(orders.map((o) => o.model)));
  ok("post: the repair gets Muse's picture and the product, in Nano Banana's words", orders[1].input.image_input.length === 2 && !orders[1].input.images && /^Edit image 1/.test(orders[1].input.prompt) && !/@Image|LAST CHECK/.test(orders[1].input.prompt), orders[1].input.prompt.slice(0, 200));
  ok("post: try 2 is checked with the new picture", r.sent.filter((s) => s.name === CHECK)[1].body.messages[0].content[1].image_url.url === `${LINK}t2.jpg`);
}
for (const [what, fault, why] of [["a word the check can't read", { text_seen: words.slice(1) }, "words"], ["a low score", { score: 4, stop: 4, problems: ["Remove the leaves."] }, "weak"], ["a cheap look", { fake_look: true }, "look"]]) {
  const r = await go(web1, post, { [IDEA]: () => said(idea, 1), [CHECK]: () => said(judge(fault), 0.5) }), x = result(r);
  ok(`post: ${what} = one picture is paid, and the owner is told`, x.ok && !x.good && x.tries === 1 && x.credits === 7.5 && x.why.join() === why && r.sent.filter((s) => s.name === "kie: start").length === 1, JSON.stringify(x));
}
{
  const r = await go(web1, post, { [IDEA]: () => said(idea, 1), [CHECK]: (q) => said(judge(q.times === 1 ? { product_same: false } : {}), 0.5) }), x = result(r);
  ok("post: another product in the picture is drawn again", x.good && x.tries === 2, JSON.stringify(x));
}
{
  const r = await go(web1, post, { [IDEA]: () => said(idea, 1), [CHECK]: () => said(judge({ text_seen: ["අමමේ! ජූස්?", ...words.slice(1)], text_again: [...words].reverse() }), 0.5) }), x = result(r);
  ok("post: one misread vowel sign does not spoil a correct picture", x.good && x.tries === 1 && !x.wrong.length, JSON.stringify(x));
}
{
  const r = await go(web1, post, { [IDEA]: () => said(idea, 1), [CHECK]: () => said(judge({ invented: ["a green WhatsApp sign next to the phone number"] }), 0.5) }), x = result(r);
  ok("post: the checker knows which decorations the design asks for", /small order, phone and delivery icons belong to the chosen design/.test(r.sent.find((s) => s.name === CHECK).body.messages[0].content[0].text));
  ok("post: the checker knows whose ad it is", r.sent.find((s) => s.name === CHECK).body.messages[0].content[0].text.includes('The ad is for the business "'));
  ok("post: an invented WhatsApp sign is shown to the owner, with the reason", !x.good && x.tries === 1 && x.why.join() === "invented" && /Remove this, nobody gave it: a green WhatsApp sign/.test(x.notes.join()), JSON.stringify(x));
  const said1 = JSON.stringify(r.sent.find((s) => s.name === IDEA).body), drawn = r.sent.find((s) => s.name === "kie: start").body.input.prompt;
  ok("post: the idea and the picture are told not to add contacts or box words", /Never mention WhatsApp/.test(said1) && /never the WhatsApp sign/.test(drawn) && /do not make up words for it/.test(drawn));
}
{
  const r = await go(web1, post, { [IDEA]: (q) => (q.times < 3 ? saysNo(429, "rate limited") : q.times === 3 ? { json: { error: { message: "timeout of 240000ms exceeded" } } } : said(idea, 1)), [CHECK]: () => said(judge(), 0.5) }), x = result(r);
  ok("post: busy three times, then it works", x.ok && r.order.filter((n) => n === `Wait: ${IDEA}`).length === 3, JSON.stringify(x));
}
{
  const r = await go(web1, post, { [IDEA]: () => saysNo(402, "Insufficient credits") }), x = result(r);
  ok("post: no credits = stops at once, kind words, no picture", !x.ok && /^kie says your credit/.test(x.problem) && x.credits === 0 && r.order.filter((n) => n === IDEA).length === 1 && !r.order.includes("kie: start"), JSON.stringify(x));
}
{
  const r = await go(web1, post, { [IDEA]: () => saysNo(500, "server error") }), x = result(r);
  ok("post: always busy = gives up after 7 questions", !x.ok && r.order.filter((n) => n === IDEA).length === 7 && x.credits === 0, `${r.order.filter((n) => n === IDEA).length} ${JSON.stringify(x)}`);
}
{
  const r = await go(web1, post, { [IDEA]: () => said(idea, 1), [CHECK]: () => saysNo(402, "Insufficient credits") }), x = result(r);
  ok("post: the check has no credits = the picture is kept and marked", x.ok && !x.good && x.tries === 1 && x.credits === 7, JSON.stringify(x));
}
{
  const r = await go(web1, post, { [IDEA]: () => said(idea, 1), [CHECK]: () => said(judge({ product_same: false }), 0.5), "kie: start": (q) => ({ json: q.times === 1 ? { code: 200, data: { taskId: "t1" } } : { code: 402, msg: "Insufficient credits" } }) }), x = result(r);
  ok("post: credits run out before try 2 = the first picture is kept", x.ok && !x.good && x.credits === 7.5, JSON.stringify(x));
}
{
  const r = await go(web2, video, { [PLAN]: () => said(motion, 0.9), [WATCH]: () => pieces(watch, 0.4) }, (q) => (q.url.endsWith("t1") ? 4 : 20)), x = result(r);
  ok("video: finished and good, all costs in", x.ok && x.good && x.credits === 25.3, JSON.stringify(x));
  const c = r.sent.find((s) => s.name === WATCH).body.messages[0].content;
  ok("video: watched by kie's own link, with the product link", c[0].image_url.url === `${LINK}t2.jpg` && /-t1\.jpg$/.test(c[1].image_url.url) && c.at(-1).type === "text", JSON.stringify(c).slice(0, 300));
}
{
  const r = await go(web2, video, { [PLAN]: () => said(motion, 0.9), [WATCH]: () => saysNo(422, "bad file") }, (q) => (q.url.endsWith("t1") ? 4 : 20)), x = result(r);
  ok("video: a refused check keeps the video and says so", x.ok && !x.good && x.credits === 24.9, JSON.stringify(x));
}
// The nine detailed designs: OpenAI writes the words, the recipe draws them.
{
  const WORDS = "Write the words";
  const webO = web1, webK = structuredClone(web1); webK.nodes.find((n) => n.name === "Settings").parameters.assignments.assignments.find((a) => a.name === "design_words").value = "kie"; // the other setting
  const more = { kind: "Food", goal: "More orders", buyers: "Families", about: "Home food", details: [["Open", "Every day"]], post: [["Days", "Friday to Sunday"]], order_label: "ORDER NOW", delivery_line: "HOME DELIVERY RS. 450", website: "www.feeder.lk", colours: ["#aa0000"] };
  const order = (style, form = {}, files = post.files) => ({ ...post, files, form: { ...postForm, "Design style": style, More: more, ...form } });
  const openai = (o) => ({ json: { output: [{ content: [{ type: "output_text", text: JSON.stringify(o) }] }], usage: { input_tokens: 2000, output_tokens: 500 } } });
  const feast = { photo: "food", texts: { tag: "Weekend", kicker: "එකට බත් කමුද?", script: "ඔයා වෙනුවෙන්", headline: "කීරිසම්බා\nFried Rice", closing: "" }, hero: "A plate of rice.", colours: { main: "#7a1020", dark: "#120406", accent: "nonsense" }, caption: "බඩගිනිද?", hashtags: ["rice", "#sri lanka"], other_headlines: ["අ", "ආ"] };
  const seen = ["Feeder", "Weekend එකට බත් කමුද?", "ඔයා වෙනුවෙන්", "කීරිසම්බා", "Fried Rice", "රු. 1,650", "ORDER NOW", "0770570109", "HOME DELIVERY", "RS. 450"];
  const night = order("Food night", {}, [{ name: "Product_photo", path: "s/p.jpg" }, { name: "Logo", path: "s/l.jpg" }]);
  {
    const r = await go(webO, night, { [WORDS]: () => openai(feast), [CHECK]: () => said(judge({ text_seen: seen.slice(1) }), 0.5) }), x = result(r), start = r.sent.find((s) => s.name === "kie: start").body.input, q = r.sent.find((s) => s.name === WORDS);
    ok("design: made, good, headline and caption saved", x.ok && x.good && x.tries === 1 && x.headline === "කීරිසම්බා Fried Rice" && /බඩගිනිද/.test(x.caption) && /#srilanka/.test(x.caption), JSON.stringify(x));
    ok("design: cost = picture + check + OpenAI", x.credits === 6.5 && x.openai_usd === 0.0045 && x.cost_lkr === 12.32 && x.words_by === "openai", JSON.stringify([x.credits, x.openai_usd, x.cost_lkr]));
    ok("design: OpenAI sees the photo and everything the shop told us", q.url.startsWith("https://api.openai.com/") && q.body.model === "gpt-6.1-terra" && q.body.prompt_cache_options.mode === "explicit" && q.body.input[0].content[1].image_url.startsWith("data:image/jpeg;base64,") && ["Families", "Friday to Sunday", "Home food", "#aa0000"].every((t) => q.body.input[0].content[0].text.includes(t)));
    ok("design: kie is not asked for ideas", !r.order.includes(IDEA));
    ok("design: the recipe is filled in, nothing is left open", /ad for a restaurant/.test(start.prompt) && start.prompt.includes("#7a1020") && start.prompt.includes("#ffc83d") && !/[«»]|undefined/.test(start.prompt) && start.prompt.includes('"HOME DELIVERY RS. 450"') && !start.prompt.includes('"Feeder"'), start.prompt.slice(0, 400));
    const orders = r.sent.filter((s) => s.name === "kie: start");
    ok("design: the picture is drawn once, by Muse on kie, and by nothing else", orders.length === 1 && orders.every((s) => s.url.startsWith("https://api.kie.ai/") && s.body.model === "muse/image-2-0" && s.body.input.resolution === "2K") && !r.order.some((n) => /^Make with/.test(n)), JSON.stringify(orders.map((s) => [s.url, s.body.model, s.body.input.resolution])));
    ok("design: product first, then the logo", start.images.length === 2 && /@Image2 is the logo/.test(start.prompt) && /real food/.test(start.prompt));
    ok("design: the check compares with the product photo by its link", r.sent.find((s) => s.name === CHECK).body.messages[0].content[2].image_url.url === start.images[0]);
    ok("muse: only the fields it accepts, and every photo by its @name", Object.keys(start).sort().join() === "aspect_ratio,images,output_format,prompt,resolution" && !/(?<!@)\b[Ii]mage [0-9]/.test(start.prompt) && start.images.every((u) => /^https:/.test(u)), Object.keys(start).join());
    ok("muse: a given logo is used as it is", /The logo is used exactly as it is/.test(start.prompt) && !/There is no logo/.test(start.prompt));
    ok("design: Lami remembers it for the next post", x.memory.way === "Food night" && x.memory.headline.startsWith("කීරිසම්බා"));
  }
  {
    const r = await go(webO, night, { [WORDS]: () => openai(feast), [CHECK]: (c) => said(judge({ text_seen: seen.slice(1).map((t) => t.replace("කීරිසම්බා", "කිරිසම්බා")) }), 0.5) }), x = result(r);
    ok("design: a wrong letter is shown to the owner, no second picture is paid", !x.good && x.tries === 1 && x.wrong.some((t) => t.includes("කීරිසම්බා")), JSON.stringify(x));
  }
  {
    const extra = [...seen.slice(1), "සුපිරි රසයි"], r = await go(webO, night, { [WORDS]: () => openai(feast), [CHECK]: () => said(judge({ text_seen: extra }), 0.5) }), x = result(r);
    ok("design: words nobody asked for are found", !x.good && x.why.join() === "invented", JSON.stringify(x));
  }
  {
    const cards = { photo: "food", texts: { side_en: "LUNCH PACKS", headline: "උයන්න වෙලාවක් නැද්ද?", card1: ["Single Pack", "දවල් කෑම Rs. 450"], card2: [] }, hero: "Pots.", colours: {}, caption: "a", hashtags: [] };
    const r = await go(webO, order("Price cards"), { [WORDS]: () => openai(cards), [CHECK]: () => said(judge({ text_seen: ["Feeder", "උයන්න", "වෙලාවක් නැද්ද?", "LUNCH PACKS", "Single Pack", "දවල් කෑම", "ORDER NOW", "0770570109", "HOME DELIVERY RS.", "Rs. 450", "450"] }), 0.5) }), x = result(r), p = r.sent.find((s) => s.name === "kie: start").body.input.prompt;
    ok("design: price cards are read in any order, and use only their own prices", x.good && !p.includes("1,650") && p.includes('"Feeder"'), JSON.stringify(x));
  }
  {
    const r = await go(webO, night, { [WORDS]: () => ({ json: { error: { message: "You exceeded your current quota" } } }), [IDEA]: () => said(feast, 1), [CHECK]: () => said(judge({ text_seen: seen.slice(1) }), 0.5) }), x = result(r);
    ok("design: OpenAI is down = kie writes the words", x.good && x.words_by === "kie" && x.credits === 7.5 && r.sent.find((s) => s.name === IDEA).body.messages[0].content[0].text.includes("THE PLACES FOR WORDS"), JSON.stringify(x));
  }
  {
    const r = await go(webK, night, { [IDEA]: () => said(feast, 0.66), [CHECK]: () => said(judge({ text_seen: seen.slice(1) }), 0.5) }, 4), x = result(r);
    ok("design: the cheaper setting: kie writes the words, one 1K picture, one check = about 9 rupees", x.good && x.words_by === "kie" && x.openai_usd === 0 && x.credits === 5.16 && x.cost_lkr === 8.59 && !r.order.includes(WORDS), JSON.stringify(x));
  }
  {
    const r = await go(webO, order("Food night", { Headline: "අපේ බත්" }), { [WORDS]: () => openai(feast), [CHECK]: () => said(judge(), 0.5) });
    ok("design: the owner's own headline is used", r.sent.find((s) => s.name === "kie: start").body.input.prompt.includes('"අපේ බත්" (HEADLINE'));
  }
  {
    const sly = { ...feast, caption: "බඩගිනිද?\nකෝල් කරන්න නැත්නම් WhatsApp කරන්න: 0770570109" };
    const r = await go(webO, night, { [WORDS]: () => openai(sly), [CHECK]: () => said(judge({ text_seen: seen.slice(1) }), 0.5) }), x = result(r);
    ok("design: a WhatsApp nobody gave never reaches the caption", !/whatsapp/i.test(x.caption) && /බඩගිනිද/.test(x.caption) && /0770570109/.test(x.caption) && /Never write WhatsApp/.test(r.sent.find((s) => s.name === WORDS).body.input[0].content[0].text), x.caption);
  }
  {
    const rude = judge({ text_seen: seen, product_same: false, problems: [`Remove the word '${night.form["Business name"]}' which makes no sense.`, "Make the shadow softer."] });
    const r = await go(webO, night, { [WORDS]: () => openai(feast), [CHECK]: () => said(rude, 0.5) }), fix = JSON.stringify(r.sent.filter((s) => s.name === "kie: start").at(-1).body);
    ok("design: a repair never takes the shop's own name away", !/makes no sense/.test(fix) && /Make the shadow softer/.test(fix), fix.slice(-600));
  }
  {
    const r = await go(webO, order("Food night", { Language: "English" }), { [IDEA]: () => said(idea, 1), [CHECK]: () => said(judge(), 0.5) });
    ok("design: an English post takes the old way until the English designs are ready", !r.order.includes(WORDS) && r.order.includes(IDEA));
  }
  const { DESIGNS, recipe } = await import("./lami-designs.mjs");
  for (const d of Object.values(DESIGNS)) {
    const x = recipe({ style: d.en, sinhala: true, business: "B", productName: "P", facts: "", phone: "1", price: "2", ratio: "9:16", more });
    if (!x.on || /undefined|\[object/.test(x.art + x.ask) || !x.order.every((k) => x.places[k]) || !/9:16/.test(x.art) || (x.art + "").length > 12000) ok(`design ${d.en}: complete`, false, x.order.filter((k) => !x.places[k]).join());
  }
  ok("design: all nine recipes are complete", Object.keys(DESIGNS).length === 9);

  // "New look every time": Lami is the art director.
  const { LOOKS } = await import("./lami-designs.mjs"), ANY = "Let Lami choose";
  const plan = (key, n = 1) => ({ ideas: [{ way: "two_sides", headline: "දෙන්නටම ඒ කොනද?", score: 9 }, { way: "secret", headline: "රහසක්", score: 5 }], way: "two_sides", pick: key, texts: { top: "", headline: "දෙන්නටම\nඒ කොනද?", under: "පිස්ටා කේක්", points: [] }, art: { idea: `IDEA${n}`, scene: `SCENE${n}`, layout: `LAYOUT${n}`, detail: `DETAIL${n}` }, hero: "A cake.", colours: { main: "#58c9b5", dark: "#103f3c", accent: "#cff8ea" }, caption: "කන්න එන්න", hashtags: [] });
  const offered = (q) => Object.keys(LOOKS).filter((k) => q.body.input[0].content[0].text.includes(`- ${k} (`));
  const words = ["Feeder", "දෙන්නටම", "ඒ කොනද?", "පිස්ටා කේක්", "රු. 1,650", "ORDER NOW", "0770570109", "HOME DELIVERY RS. 450"];
  let memory = []; const used = [];
  for (let n = 1; n <= 6; n++) {
    let key;
    const r = await go(webO, { ...order(ANY), memory }, { [WORDS]: (c) => openai(plan(key = offered(c)[0], n)), [CHECK]: () => said(judge({ text_seen: words }), 0.5) }, 4), x = result(r), p = r.sent.find((s) => s.name === "kie: start").body.input.prompt;
    if (n === 1) {
      const q = r.sent.find((s) => s.name === WORDS).body.input[0].content[0].text;
      ok("new look: 4 looks and 3 ways of thinking are offered", offered(r.sent.find((s) => s.name === WORDS)).length === 4 && /score it 1 to 10/.test(q) && !/undefined|\[object/.test(q));
      const f = r.sent.find((s) => s.name === WORDS).body.text.format;
      ok("new look: the writer must answer in the fixed form", f.type === "json_schema" && f.strict && f.schema.required.includes("texts") && f.schema.properties.pick.enum.length === 4 && f.schema.properties.texts.required.join() === "top,headline,under,points", JSON.stringify(f).slice(0, 300));
      ok("new look: the picture order has the idea, scene, layout and detail, and nothing is open", ["IDEA1", "SCENE1", "LAYOUT1", "DETAIL1", "#58c9b5", "ඒ කොනද?"].every((t) => p.includes(t)) && !/[«»]|undefined|\[object/.test(p), p.slice(0, 600));
      ok("new look: one picture, one check, about 10 rupees", x.tries === 1 && r.sent.filter((s) => s.name === "kie: start").length === 1 && x.credits === 4.5 && x.cost_lkr < 10, JSON.stringify(x));
      ok("new look: Lami remembers the look, the idea and the colours", x.memory.way === key && x.memory.look.world === key && x.memory.look.idea === "two_sides" && x.memory.look.scene === "SCENE1" && x.memory.look.colours.includes("#58c9b5"), JSON.stringify(x.memory));
      ok("votes: the look comes back with the picture, so a vote knows what it is about", x.look.world === key && x.look.idea === "two_sides", JSON.stringify(x.look));
    }
    if (n === 2) ok("new look: the next order names the last post to stay away from", r.sent.find((s) => s.name === WORDS).body.input[0].content[0].text.includes("SCENE1"));
    used.push(key); memory = [...memory, x.memory];
  }
  ok("new look: six posts in a row, six different looks", new Set(used).size === 6, used.join());
  ok("new look: lettering and the place of the order details never repeat next to each other", memory.every((m, i) => !i || m.look.strip !== memory[i - 1].look.strip), memory.map((m) => m.look.strip).join());
  const ask = (style, past, extra = {}) => recipe({ style, sinhala: true, business: "B", productName: "P", facts: "", phone: "1", price: "2", ratio: "4:5", more: { ...more, ...extra } }, past);
  const change = ask(ANY, memory, { again: memory[5].headline });
  ok("new look: a change keeps the post's own look and scene", Object.keys(change.looks).length === 1 && /WANTS ONE CHANGE/.test(change.ask) && /Keep the look, the scene/.test(change.ask), Object.keys(change.looks).join());
  ok("new look: a picked design is drawn once, then it is only the taste", !ask("Food night", []).looks && Object.keys(ask("Food night", [{ way: "Food night", headline: "x" }]).looks).length === 4);
  ok("new look: a real logo is never turned on its side", Array.from({ length: 12 }, (_, i) => { const past = []; for (let n = 0; n <= i; n++) { const x = recipe({ style: ANY, sinhala: true, business: "B", productName: "P", facts: "", phone: "1", price: "2", ratio: "4:5", logo: { data: "x" }, more }, past), l = Object.values(x.looks)[0]; past.push({ way: l.name, headline: `h${n}`, look: { world: Object.keys(x.looks)[0], letters: l.letters, strip: l.strip, price: l.price, name: l.name_at, tone: l.tone, colours: [], scene: "", layout: "" } }); } return past.at(-1).look.name; }).every((n) => n !== "side"));
  const inside = (v) => (Array.isArray(v) ? (typeof v[0] === "object" ? parts(v[0]) : []) : v && typeof v === "object" ? parts(v) : []), parts = (o) => Object.entries(o).flatMap(([k, v]) => [k, ...inside(v)]).sort();
  const formed = (f) => Object.entries(f.properties).flatMap(([k, v]) => [k, ...(v.properties ? formed(v) : v.items?.properties ? formed(v.items) : [])]).sort();
  ok("new look: the fixed form has every part the question asks for", [ask(ANY, memory), change].every((d) => parts(JSON.parse(d.ask.slice(d.ask.lastIndexOf("\n{") + 1))).join() === formed(d.form).join()), formed(change.form).join());
  {
    const V = (x) => ({ worlds: {}, letters: {}, tones: {}, ideas: {}, colours: [], better: [], loved: [], not: [], weak: [], ...x }), many = (past, taste) => Array.from({ length: 60 }, () => ask(ANY, past, { taste: V(taste) }));
    const before = { way: "x", headline: "x", look: { world: "paper" } };
    ok("votes: a loved look is offered again and again, next to new ones", many([], { worlds: { morning: 2 } }).every((d) => d.looks.morning && Object.keys(d.looks).length === 4));
    ok("votes: but never right after a post that had it", many([{ ...before, look: { world: "morning" } }], { worlds: { morning: 2 } }).every((d) => !d.looks.morning));
    ok("votes: a look they don't like is not offered", many([], { worlds: { morning: -1, tiles: -2 } }).every((d) => !d.looks.morning && !d.looks.tiles));
    ok("votes: when they dislike nearly everything, there are still four looks", many([], { worlds: Object.fromEntries(Object.keys(LOOKS).slice(1).map((k) => [k, -1])) }).every((d) => Object.keys(d.looks).length === 4));
    ok("votes: letters and feeling follow them too", many([], { letters: { round: -1 }, tones: { dark: -1 }, ideas: { secret: -1 } }).every((d) => !/- secret:/.test(d.ask) && Object.values(d.looks).every((l) => l.letters !== "round" && l.tone !== "dark")));
    ok("votes: still many different looks", new Set(many([], { worlds: { morning: 2 } }).flatMap((d) => Object.keys(d.looks))).size >= 9);
    const d = ask(ANY, [], { taste: V({ better: ["busy", "product"], colours: ["#ff0000"], loved: [{ world: "paper", scene: "LOVEDSCENE", headline: "HH", why: ["colours"] }], not: [{ world: "tiles", scene: "BADSCENE", headline: "", why: ["busy"] }] }) });
    ok("votes: the art director reads them in plain words", ["THE OWNER'S TASTE", "LOVEDSCENE", "BADSCENE", "the colours", "too many things in it", "#ff0000", "Fewer things"].every((x) => d.ask.includes(x)) && !/undefined|\[object/.test(d.ask), d.ask.slice(900, 2600));
    ok("votes: the picture maker is told what to do better", Object.values(d.looks).every((l) => /at most 2 other things/.test(l.art) && /exactly the shape/.test(l.art)));
    ok("votes: a shop without votes gets the same question as before", !/OWNER'S TASTE|DO BETTER/.test(ask(ANY, []).ask) && !/OWNER'S TASTE|DO BETTER/.test(ask(ANY, [], { taste: null }).ask));
    const again = ask(ANY, memory, { again: memory[5].headline, taste: V({ worlds: { [memory[5].look.world]: -2 }, better: ["busy"] }) });
    ok("votes: a small change keeps its look, and still does it better", Object.keys(again.looks).join() === memory[5].look.world && /Fewer things/.test(again.ask) && !/OWNER'S TASTE/.test(again.ask));
  }
  ok("new look: every look is complete", Object.values(LOOKS).every((l) => l.en && l.group && l.fits.length && l.letters && l.look) && Object.keys(LOOKS).length === 20);
}
// Muse draws first. When it can't, Nano Banana 3 draws the same order, once.
{
  const think = { [IDEA]: () => said(idea, 1), [CHECK]: () => said(judge(), 0.5) }, credits = (q) => (q.url.endsWith("t1") ? 1 : 4);
  const orders = (r) => r.sent.filter((s) => s.name === "kie: start").map((s) => s.body), models = (r) => orders(r).map((o) => o.model).join();
  const state = (n, o) => (q) => (q.url.endsWith(`t${n}`) ? { json: { code: 200, data: { creditsConsumed: 0, ...o } } } : { json: { code: 200, data: { state: "success", creditsConsumed: 4, resultJson: JSON.stringify({ resultUrls: [`${LINK}${q.url.split("=").pop()}.jpg`] }) } } });
  {
    const r = await go(web1, post, think, credits), x = result(r), [o] = orders(r);
    ok("muse: one picture, 1 credit", x.good && x.tries === 1 && models(r) === "muse/image-2-0" && x.credits === 2.5, JSON.stringify(x));
    ok("muse: a shop without a logo gets plain letters, and the headline is spelled out", /"Feeder" is only a name. There is no logo/.test(o.input.prompt) && o.input.prompt.includes("අම්මේ! = අ + ම් + මේ + !") && /in ට් it is a small open flag/.test(o.input.prompt), o.input.prompt.slice(-900));
  }
  {
    const r = await go(web1, post, { ...think, "kie: ask": state(1, { state: "fail", failMsg: "blocked by the content policy" }) }), x = result(r), o = orders(r);
    ok("muse: it fails = Nano Banana 3 draws the same order, and only its price counts", x.ok && x.good && x.tries === 1 && models(r) === "muse/image-2-0,nano-banana-3" && x.credits === 5.5 && o[1].input.resolution === "1K" && o[1].input.image_input.join() === o[0].input.images.join() && /Image 1 = THE PRODUCT/.test(o[1].input.prompt) && !/@Image|LAST CHECK/.test(o[1].input.prompt), JSON.stringify([x, models(r)]));
    ok("muse: the check looks at the backup's picture", r.sent.find((s) => s.name === CHECK).body.messages[0].content[1].image_url.url === `${LINK}t2.jpg`);
  }
  {
    const r = await go(web1, post, { ...think, "kie: start": (q) => ({ json: q.times === 1 ? { code: 422, msg: "This field is not supported", data: null } : { code: 200, data: { taskId: "t2" } } }) }, 4), x = result(r);
    ok("muse: it refuses the order = the backup draws it", x.ok && x.good && models(r) === "muse/image-2-0,nano-banana-3" && x.credits === 5.5, JSON.stringify(x));
  }
  {
    const r = await go(web1, post, { ...think, "kie: start": (q) => ({ json: q.times === 1 ? { error: { message: "timeout of 120000ms exceeded" } } : { code: 200, data: { taskId: "t2" } } }) }, 4), x = result(r);
    ok("muse: no answer at all = the backup draws it", x.ok && x.good && models(r) === "muse/image-2-0,nano-banana-3", JSON.stringify(x));
  }
  {
    const r = await go(web1, post, { ...think, "kie: ask": () => ({ json: { code: 200, data: { state: "fail", failMsg: "no luck", creditsConsumed: 0 } } }) }), x = result(r);
    ok("muse: both fail = it stops after two, says why, costs no picture", !x.ok && /no luck/.test(x.problem) && models(r) === "muse/image-2-0,nano-banana-3" && x.credits === 1, JSON.stringify(x));
  }
  {
    const r = await go(web1, post, { ...think, "kie: start": (q) => ({ json: q.times === 1 ? { code: 200, data: { taskId: "t1" } } : { code: 500, msg: "server error" } }), "kie: ask": () => ({ json: { code: 200, data: { state: "fail", failMsg: "no luck", creditsConsumed: 0 } } }) }), x = result(r);
    ok("muse: it fails and the backup does not start = it stops", !x.ok && x.problem && orders(r).length === 2, JSON.stringify(x));
  }
  {
    const r = await go(web1, post, { ...think, "kie: start": () => ({ json: { code: 402, msg: "Insufficient credits" } }) }), x = result(r);
    ok("muse: no credits = the backup is not asked", !x.ok && /credits are used up/.test(x.problem) && orders(r).length === 1, JSON.stringify(x));
  }
  {
    const r = await go(web1, post, { ...think, "Upload: Choose the best idea": () => ({ json: { error: { message: "down" } } }), "kie: upload": () => ({ json: { error: { message: "down" } } }) }), x = result(r);
    ok("muse: the photos can't be sent = no picture is ordered", !x.ok && orders(r).length === 0, JSON.stringify(x));
  }
  {
    const r = await go(web1, post, { ...think, "kie: ask": state(1, { state: "fail", failMsg: "no" }), [CHECK]: (q) => said(judge(q.times === 1 ? { product_same: false } : {}), 0.5) }), x = result(r);
    ok("muse: backup, then a repair = three orders at most", x.ok && x.good && models(r) === "muse/image-2-0,nano-banana-3,nano-banana-3" && x.tries === 2, JSON.stringify([x, models(r)]));
  }
  {
    const old = structuredClone(web1); old.nodes.find((n) => n.name === "Settings").parameters.assignments.assignments.find((a) => a.name === "kie_picture_model").value = "nano-banana-3";
    const r = await go(old, post, think, 4), x = result(r), [o] = orders(r);
    ok("muse: one word in Settings goes back to Nano Banana 3, exactly as before", x.good && models(r) === "nano-banana-3" && o.input.resolution === "1K" && o.input.image_input.length === 1 && !/@Image|LAST CHECK/.test(o.input.prompt) && x.credits === 5.5, JSON.stringify([x, o.input.resolution]));
  }
  {
    const r = await go(web1, post, { ...think, [CHECK]: () => said(judge({ invented: ["a whisk emblem next to the name Feeder"] }), 0.5) }, credits), x = result(r);
    ok("muse: an invented logo is found and shown to the owner", !x.good && x.why.join() === "invented" && x.tries === 1 && /this business has no logo/.test(r.sent.find((s) => s.name === CHECK).body.messages[0].content[0].text), JSON.stringify(x));
  }
  ok("muse: the video workflow is not touched", !JSON.stringify(web2).includes("muse/"));
}
// The two form versions, up to the page they show.
for (const [f, start, form, files, think, credits] of [
  ["Lami 1 - Create post picture - v4 kie thinking.json", "Create a post", postForm, { Product_photo: 1 }, { [IDEA]: () => said(idea, 1.3), [CHECK]: () => said(judge(), 0.45) }, 6],
  ["Lami 2 - Make it move - v4 kie thinking.json", "Make it move", video.form, { Product_photo: 1, Finished_Lami_picture: 1 }, { [PLAN]: () => said(motion, 0.9), [WATCH]: () => said(watch, 0.4) }, 6],
]) {
  const binary = Object.fromEntries(Object.keys(files).map((k) => [k, file().binary.data]));
  const r = await play(load(f), { name: start, items: [{ json: form, binary }] }, world(think, credits, {})), page = r.$("Build the page").first().json;
  ok(`${start} (form): makes its page`, page.ok && page.good, JSON.stringify(page).slice(0, 300));
  console.log("     ", page.html.match(/<p>(?:This post used|\d+ seconds)[^<]*/)?.[0]);
}
console.log(`\n${good} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
