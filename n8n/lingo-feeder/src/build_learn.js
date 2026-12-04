// Lingo Feeder learning (nightly): finished chats → ONE OpenAI call that reviews them and proposes
// lessons (a product FAQ or a style line). The outcome of each chat is the signal: an order is the
// reward, a customer who went quiet or said no is the penalty. Names, addresses and phone numbers
// never leave: phone numbers are masked in SQL, order details here. Nothing goes live without the
// checks in "Read Lessons" and (unless auto_approve) approval in admin.
// @include lib.js
const b = $('Learn Batch').first().json || {};
const chats = Array.isArray(b.chats) ? b.chats : [];
if (b.off || !chats.length) return [];
const cfg = b.cfg || {};
const products = Array.isArray(b.products) ? b.products : [];

// Order details (our details form, a lead form, a summary with their name and address) → one placeholder.
const DETAILS = /(👤|🏠|📍|📞|\[phone\]|නම\s*[:：]|ලිපිනය|දුරකථන|\bname\s*[:：]|address\s*[:：]|street address|full name|nama\s*[:：]|lipinaya)/i;
// A bare address or name typed after Lingo asked for details ("No 7, Lake Road, Kandy") has no label:
// the customer's message right after a masked one is masked too, and so is anything that looks like an address.
const ADDRESS = /\b(no|road|rd|lane|mawatha|mw|para|place|street|junction|watta|uyana|gama)\b|පාර|මාවත|පටුමග|අංක|වත්ත|උයන|\d+\s*\/\s*\d+|\d.*,|,.*\d/i;
const maskTurns = turns => {
  let prevMasked = false;
  return (turns || []).filter(x => x && x.t).map(x => {
    const t = String(x.t).replace(/\s+/g, ' ').trim();
    const hide = DETAILS.test(t) || (x.r === 'c' && !/^\[tapped/.test(t) && (prevMasked || ADDRESS.test(t)));
    if (!/^\[tapped/.test(t)) prevMasked = hide;
    return { ...x, t: hide ? '[order details]' : t };
  });
};
const who = x => (x.r === 'c' ? 'Customer' : x.r === 's' ? 'Shop staff' : x.ai ? 'Lingo (AI)' : 'Lingo (fixed)');
const OUTCOME = { ordered: 'ORDERED (good)', not_interested: 'said no', no_reply: 'stopped replying', cancelled: 'cancelled the order' };

const chatText = chats.map((c, i) => [
  `CHAT ${i + 1} · product ${c.product_id || 'unknown'} · outcome: ${OUTCOME[c.outcome] || c.outcome} · writes ${c.lang || 'si'}`,
  ...maskTurns(c.turns).map(x => `${who(x)}: ${cut(x.t, 300)}`),
].join('\n')).join('\n\n');

const productText = products.map(p => [
  `PRODUCT ${p.id}: ${p.name} · Rs. ${money(p.price)} + delivery Rs. ${money(p.delivery_fee)}`,
  p.ingredients ? `Ingredients: ${p.ingredients}` : '',
  p.how_to_use ? `How to use: ${p.how_to_use}` : '',
  p.precautions ? `Precautions: ${p.precautions}` : '',
  p.benefits ? `Customers ask about it for (never a promise): ${p.benefits}` : '',
  ...(Array.isArray(p.faqs) ? p.faqs.slice(0, 25).map(f => (f && f.q ? `Known FAQ: ${f.q} → ${f.a}` : '')) : []),
  ...(Array.isArray(p.pending) ? p.pending.map(q => `Already proposed: ${q}`) : []),
].filter(Boolean).join('\n')).join('\n\n');

const style = String(typeof b.style === 'string' ? b.style : '').trim();
const LEARN = `You coach Lingo, the WhatsApp sales assistant of Sri Lankan online shops (Ayurvedic, herbal and home products, cash on delivery). You read finished chats and decide what Lingo should learn so that next time more customers order. Each chat shows its OUTCOME: an order is good, a customer who stopped replying or said no is bad. Look at what Lingo said just before the customer ordered or went quiet.

Return JSON {"lessons": [...]} with at most 8 lessons, best first. Return an empty list if nothing is worth learning.
- kind "faq": a question customers really ask about a product that Lingo answered badly (wrong, vague, repeated, "we'll check", the customer asked again or went quiet) or that the shop staff had to answer. q = the question in the customer's own words and style. a = the best short answer (1-2 short lines, the same language style as q: Sinhala script / Singlish / English, the way Lingo writes). When "Shop staff" answered it, use the staff's answer. product_id = the product it is about.
- kind "style": a general way of answering that clearly worked or failed in several chats (e.g. "when they ask the price twice, give the total with delivery and ask how many packs"). q = a 3-6 word title, a = the instruction in one English sentence. product_id 0. At most 2.
- why = one short English line: what happened in which chats. chats = in how many of these chats it came up.

RULES (a lesson that breaks one is useless):
- Only facts from PRODUCT. Never invent prices, discounts, numbers, ingredients, results, time frames or delivery promises.
- NO HEALTH CLAIMS: never say or hint that a product cures, treats, controls, reduces, lowers, burns, prevents, relieves or helps an illness, a symptom or a body number (sugar, cholesterol, pressure, weight, fat, liver, gastritis, piles, joints, pain…), not even with "may" or "supports". No kilos, days-to-results, "guaranteed", "permanent", "no side effects". For "will it work / lower my sugar": everyone is different, keep the doctor's medicine and ask the doctor, then what it's made of and how it's used.
- Never put a customer's name, phone number or address in a lesson. Never 🙏. Never claim Lingo is human.
- Don't repeat a Known FAQ, something Already proposed, or what CURRENT STYLE NOTES already say.`;

const props = {
  lessons: { type: 'array', items: { type: 'object', additionalProperties: false,
    properties: { kind: { type: 'string', enum: ['faq', 'style'] }, product_id: { type: 'integer' }, q: { type: 'string' }, a: { type: 'string' },
                  lang: { type: 'string', enum: ['si', 'sg', 'en'] }, why: { type: 'string' }, chats: { type: 'integer' } },
    required: ['kind', 'product_id', 'q', 'a', 'lang', 'why', 'chats'] } },
};
const model = String(cfg.model || 'gpt-5.4-mini');
const req = {
  model,
  messages: [
    { role: 'system', content: LEARN },
    { role: 'user', content: `${productText || 'PRODUCTS: none known'}\n\nCURRENT STYLE NOTES:\n${style || '-'}${(b.style_pending || []).length ? '\nAlready proposed style: ' + b.style_pending.join(' | ') : ''}\n\n${chatText}` },
  ],
  response_format: { type: 'json_schema', json_schema: { name: 'lingo_lessons', strict: true, schema: { type: 'object', additionalProperties: false, properties: props, required: ['lessons'] } } },
  max_completion_tokens: 2500,
};
if (/^gpt-5/.test(model)) req.reasoning_effort = 'low';
return [{ json: { req, model, refs: chats.map(c => c.ref), products } }];
