/**
 * For Lami's local tests only: a pretend brain (instead of kie) and a pretend Meta (instead of graph.facebook.com).
 * Nothing here talks to the internet. The app under test uses its real webhook, rules, database and sending code.
 */
import { createHmac } from "node:crypto";
import { createServer } from "node:http";

export const META_SECRET = "e2e-only-meta-secret", WORD = "e2e-webhook-word";
const has = (t, r) => r.test(t);

/** What a sensible AI would say, by simple rules. `body` is exactly what the app sends to n8n. */
export function brain(body, plan = {}) {
  const sys = body.messages[0].content, x = JSON.parse(body.messages[1].content);
  if (plan.brain === "credits") return { ok: false, problem: "402 Insufficient credits", credits: 0 };
  if (plan.brain === "broken") return { ok: true, text: "Sorry, I can't do JSON", credits: 0.2 };
  const out = (o) => ({ ok: true, text: "```json\n" + JSON.stringify(o) + "\n```", credits: 0.18 });
  const items = x.PRODUCTS ?? [], find = (t) => items.find((p) => p.name.toLowerCase().split(/\W+/).some((w) => w.length > 4 && t.toLowerCase().includes(w))) ?? items.find((p) => p.id === x.TALKING_ABOUT) ?? null;
  if (sys.includes('"private_text"')) {
    const t = x.COMMENT.text;
    if (has(t, /scam|හොරු/i)) return out({ mood: "bad", hide: false, reply: "", private_text: "", needs_you: true, reason: "Says bad things about the shop" });
    if (has(t, /price|keeyada|කීයද/i)) { const p = find(`${x.POST ?? ""} ${t}`) ?? items[0]; return out({ mood: "question", hide: false, reply: `${p.price} 😊 විස්තර inbox එකට දැම්මා!`, private_text: `ආයුබෝවන්! ${p.name} එක ${p.price}යි. කීයක් ඕනද?`, needs_you: false, reason: "Asks the price" }); }
    return out({ mood: "good", hide: false, reply: "ගොඩක් ස්තූතියි! 💙", private_text: "", needs_you: false, reason: "Kind words" });
  }
  if (sys.includes('"plan"')) {
    const topics = ["product", "question", "tip", "product", "story", "offer", "product"];
    const titles = [["Study table surprise", "The cactus answers a tired student with the same tired voice."], ["Tea or juice?", "Two cups, one winner. People choose in the comments."], ["One small kitchen trick", "Freeze the fruit first. Then the juice is thick and cold."], ["The toy that talks back", "A mother calls the family to dinner. The cactus calls again."], ["How we pack your order", "Two hands, one box, a small thank-you note."], ["Weekend gift idea", "A present on the table, only the shadow gives it away."], ["Loud and small", "A tiny speaker moves a big curtain."]];
    return out({ plan: x.DAYS.flatMap((d, i) => (d.need ?? d.slots ?? [{ format: "post" }]).map((n, k) => ({ day: d.day ?? d, format: n.format ?? "post", topic: topics[(i + k) % 7], product_id: items.length ? items[(i + k) % items.length].id : null, title: titles[(i + k) % 7][0], idea: titles[(i + k) % 7][1], why: i === 0 ? "People order toys on weekends" : "" }))) });
  }
  if (sys.includes('"steps"')) {
    const t = Object.values(x.TALK.at(-1))[0];
    if (has(t, /plan|week|සතිය/i)) return out({ text: "I can fill your empty days with ideas about your own products. Shall I?", steps: [{ do: "plan_week" }] });
    if (has(t, /deliver/i)) return out({ text: "Good to know! I can remember that and tell every customer.", steps: [{ do: "teach", question: "Do you deliver?", answer: "Yes, island-wide for Rs 350, 2 to 3 days." }] });
    return out({ text: `You have ${items.length} products and ${x.WAITING?.chats ?? 0} chats waiting for you.`, steps: [] });
  }
  // a chat
  const said = x.CHAT.filter((l) => l.customer).map((l) => l.customer), t = said.at(-1) ?? "", p = find(said.join(" ")), en = !/[\u0D80-\u0DFF]/.test(t) && !/keeyada|mata|oni|eka/i.test(t);
  const a = { reply: "", intent: "other", product_id: p?.id ?? null, heat: 35, needs_you: false, why: "", lang: en ? "en" : /[\u0D80-\u0DFF]/.test(t) ? "si" : "sg", memo: p ? `Likes the ${p.name}` : "", order: null };
  const phone = t.match(/0\d{9}/)?.[0];
  if (has(t, /කැඩි|සල්ලි ආපහු|broken|refund|wrong item/i)) return out({ ...a, needs_you: true, why: "angry", intent: "complaint", heat: 10, reply: en ? "I'm so sorry about that. I'm telling the owner right now." : "අනේ සමාවෙන්න! මම දැන්ම අයිතිකාරයාට කියන්නම්. එයා ඔයාට කතා කරයි." });
  if (has(t, /%|discount|අඩු කර|special price/i)) return out({ ...a, needs_you: true, why: "no_answer", intent: "price", heat: 60, reply: en ? "Let me ask the owner about that and come back to you." : "ඒක අයිතිකාරයාගෙන් අහලා කියන්නම්." });
  if (phone && p) return out({ ...a, intent: "order", heat: 95, reply: en ? `Thank you! Your order for ${p.name} is saved. We'll call ${phone} before sending it.` : `ස්තූතියි! ${p.name} ඕඩර් එක සේව් කළා. යවන්න කලින් ${phone} එකට කතා කරන්නම්.`, order: { ready: true, product_id: p.id, qty: Number(t.match(/(?:want|oni|x)\s*(\d)/i)?.[1] ?? 1), name: t.match(/name\s+(\w+)|^(\w+),/i)?.slice(1).find(Boolean) ?? "Nimal", phone, address: t.split(phone)[1].replace(/^[\s,]+/, "") || "12 Temple Road, Kandy" } });
  if (has(t, /keeyada|price|කීය|how much/i) && p) return out({ ...a, intent: "price", heat: 55, reply: en ? `The ${p.name} is ${p.price} 😊 How many would you like?` : `${p.name} එක ${p.price}යි 😊 කීයක් ඕනද?` });
  if (has(t, /deliver|එවන|yawan/i)) return x.SHOP.delivery ? out({ ...a, intent: "delivery", heat: 65, reply: `ඔව් අපි එවනවා! ${x.SHOP.delivery}` }) : out({ ...a, intent: "delivery", needs_you: true, why: "no_answer", reply: "ඒක බලලා කියන්නම්." });
  if (has(t, /invent/i)) return out({ ...a, reply: "It's Rs 999 today only! Call 0711111111." }); // a brain that makes things up: the guard must stop it
  return out({ ...a, intent: "greeting", heat: 20, reply: en ? "Hello! What are you looking for today?" : "ආයුබෝවන්! අද මොනවද බලන්නේ?" });
}

/** graph.facebook.com, pretended: remembers every call and answers like Meta. */
export async function pretendGraph(port) {
  const calls = [], state = { fail: null };
  const server = createServer(async (req, res) => {
    let raw = ""; for await (const c of req) raw += c;
    const url = new URL(req.url, "http://x"), body = Object.fromEntries(new URLSearchParams(raw));
    calls.push({ method: req.method, path: url.pathname.replace(/^\/v[\d.]+/, ""), body, token: req.headers.authorization?.replace("Bearer ", "") });
    const say = (code, o) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
    if (state.fail) { const f = state.fail; if (!f.keep) state.fail = null; return say(f.status, { error: f.error }); }
    if (req.method === "GET") return say(200, { status_code: "FINISHED", id: "1", permalink: "https://example.test/p/1" });
    const id = `${Date.now()}${calls.length}`;
    return say(200, /\/messages$/.test(url.pathname) ? (body.messaging_product ? { messages: [{ id: `wamid.${id}` }] } : { message_id: `m_${id}` }) : { id, post_id: `111_${id}`, success: true });
  });
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  return { calls, state, close: () => server.close() };
}

/** Meta's webhook, signed the way Meta signs it. */
export function metaSender(app) {
  let n = 0;
  const now = Date.now(), id = () => `e2e-${now}-${++n}`;
  const post = async (body, secret = META_SECRET) => { const raw = JSON.stringify(body); return fetch(`${app}/api/meta/lami`, { method: "POST", headers: { "content-type": "application/json", "x-hub-signature-256": `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}` }, body: raw }); };
  return {
    post,
    whatsapp: (number, from, name, text, mid = id()) => post({ object: "whatsapp_business_account", entry: [{ id: "waba", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { phone_number_id: number }, contacts: [{ wa_id: from, profile: { name } }], messages: [{ id: mid, from, timestamp: String(Math.floor(Date.now() / 1000)), type: "text", text: { body: text } }] } }] }] }),
    messenger: (page, from, text, mid = id()) => post({ object: "page", entry: [{ id: page, time: Date.now(), messaging: [{ sender: { id: from }, recipient: { id: page }, timestamp: Date.now(), message: { mid, text } }] }] }),
    echo: (page, to, text, app_id) => post({ object: "page", entry: [{ id: page, messaging: [{ sender: { id: page }, recipient: { id: to }, message: { mid: id(), text, is_echo: true, ...(app_id ? { app_id } : {}) } }] }] }),
    instagram: (ig, from, text, mid = id()) => post({ object: "instagram", entry: [{ id: ig, messaging: [{ sender: { id: from }, recipient: { id: ig }, message: { mid, text } }] }] }),
    comment: (page, name, text, cid = id()) => post({ object: "page", entry: [{ id: page, changes: [{ field: "feed", value: { item: "comment", verb: "add", comment_id: cid, post_id: `${page}_1`, from: { id: `u-${name}`, name }, message: text } }] }] }),
    igComment: (ig, name, text, cid = id()) => post({ object: "instagram", entry: [{ id: ig, changes: [{ field: "comments", value: { id: cid, media: { id: "m1" }, from: { id: `u-${name}`, username: name }, text } }] }] }),
  };
}

/** The three channels, with pretend keys in the practice vault. */
export async function connect(sql, shop, tag = "") {
  for (const [kind, ext, name] of [["facebook", `111${tag}`, "Gift Garden"], ["instagram", `222${tag}`, "gift.garden"], ["whatsapp", `333${tag}`, "077 123 4567"]]) {
    const [{ id }] = await sql("select vault.create_secret($1, $2) as id", [`key-${kind}${tag}`, `lami-${kind}-${shop}`]);
    await sql("insert into public.lami_channels (shop_id, kind, external_id, name, token_secret, details) values ($1, $2, $3, $4, $5, $6)", [shop, kind, ext, name, id, JSON.stringify(kind === "instagram" ? { page_id: `111${tag}` } : {})]);
  }
}

/** A busy week for the practice shop, so every page has something real-looking to show (only on this computer). */
export async function busyWeek(sql, app, shop) {
  await connect(sql, shop);
  await sql("insert into public.lami_settings (key, value) values ('live_sending', '{\"on\": true}') on conflict (key) do update set value = excluded.value");
  await sql(`insert into public.lami_brains (shop_id) values ($1) on conflict do nothing`, [shop]);
  await sql(`update public.lami_brains set replies = 'auto', comments = 'auto', delivery = 'Island-wide Rs 350, 2 to 3 days.', payment = 'Cash on delivery' where shop_id = $1`, [shop]);
  await sql("insert into public.lami_faqs (shop_id, question, answer) values ($1, 'Is there a warranty?', '7 days for a new one if it is broken when it comes.')", [shop]);
  const m = metaSender(app);
  await m.whatsapp("333", "94771234567", "Nimal Perera", "dancing cactus eka keeyada?"); await wait(900);
  await m.whatsapp("333", "94771234567", "Nimal Perera", "name Nimal, cactus oni 2, 0771234567, 12 Temple Road, Kandy"); await wait(900);
  await m.whatsapp("333", "94712223334", "Dilini", "මේක නුවරට එවන්න පුළුවන්ද?"); await wait(300);
  await m.messenger("111", "9001", "Can you give 50% off for the blender?"); await wait(300);
  await m.instagram("222", "7001", "Hi! blender price?"); await wait(300);
  await m.whatsapp("333", "94765554443", "Kasun", "මට ආවේ කැඩිච්ච එකක්! සල්ලි ආපහු දෙන්න"); await wait(300);
  await m.comment("111", "Sachini", "Cactus price?"); await m.comment("111", "Cheap Deals LK", "Same one cheaper, call 0712345678"); await m.comment("111", "Ruwan", "Is this a scam?"); await m.igComment("222", "amaya.r", "So cute 😍"); await wait(1500);
  const [c] = await sql("select id, person_id from public.lami_chats where shop_id = $1 order by created_at limit 1", [shop]);
  await sql(`insert into public.lami_messages (shop_id, chat_id, who, text, state, at) select $1, $2, case when i % 9 < 5 then 'customer' else 'lami' end, 'old', 'sent', now() - (i * interval '3 hours' + interval '1 day') from generate_series(1, 130) i where (i * 7) % 5 <> 0`, [shop, c.id]);
  await sql(`update public.lami_people set name = 'Tharindu' where shop_id = $1 and external_id = '9001'`, [shop]); await sql(`update public.lami_people set name = 'Amaya' where shop_id = $1 and external_id = '7001'`, [shop]);
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
