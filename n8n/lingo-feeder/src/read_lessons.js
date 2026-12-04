// Lingo Feeder learning: the reviewer's lessons, checked before they are saved. A lesson is HELD BACK
// (kept as rejected, with the reason, never used) when its answer makes a health claim, has a number
// that isn't in the product facts, holds a phone number, or has 🙏. If the AI call failed, the chats
// stay unread and are tried again the next night.
// @include lib.js
const built = $('Build Learn Request').first().json;
const r = $('OpenAI: Learn').first().json || {};
const products = built.products || [];
const byId = {};
for (const p of products) byId[Number(p.id)] = p;
const names = products.map(p => p.name);

let got = null, error = '';
try { got = JSON.parse(String((((r.choices || [])[0] || {}).message || {}).content || '')); } catch (e) { got = null; }
if (!got || !Array.isArray(got.lessons)) error = String(((r.error || {}).message) || 'no lessons in the answer').slice(0, 300);

const nums = s => (String(s).match(/\d+(?:[.,]\d+)*/g) || []).map(x => x.replace(/,/g, '').replace(/\.0+$/, '').replace(/^0+(?=\d)/, ''));
const lessons = [];
for (const l of (got && got.lessons) || []) {
  if (!l || !['faq', 'style'].includes(l.kind)) continue;
  const p = byId[Number(l.product_id)];
  if (l.kind === 'faq' && !p) continue;                                     // a FAQ must be about a product we sent
  const q = cut(String(l.q || '').trim(), 290), a = cut(String(l.a || '').trim(), 590);
  if (Array.from(q).length < 2 || Array.from(a).length < 2) continue;
  let held = '';
  const claim = claimOf(a, names);
  if (claim) held = `health claim: ${claim}`;
  else if (/🙏/u.test(a)) held = 'uses 🙏';
  else if (/(\+?94|0)\s?7\d[\s-]?\d{3}[\s-]?\d{4}/.test(a)) held = 'has a phone number';
  else if (l.kind === 'faq') {
    const facts = [p.price, p.delivery_fee, [1, 2, 3, 4, 5].map(n => Number(p.price) * n + Number(p.delivery_fee)).join(' '), p.ingredients, p.how_to_use,
      p.precautions, JSON.stringify(p.faqs || []), '1 2 3 24 7 100'].join(' ');
    const ok = new Set(nums(facts));
    const strange = nums(a).filter(n => !ok.has(n));
    if (strange.length) held = `number not in the facts (${strange.slice(0, 3).join(', ')})`;
  }
  lessons.push({ kind: l.kind, product_id: l.kind === 'faq' ? Number(l.product_id) : null, q, a, lang: l.lang, why: cut(l.why, 590), chats: Number(l.chats) || 1, held });
}
return [{ json: { p: {
  refs: error ? [] : built.refs,                    // failed → read the same chats again tomorrow
  lessons: lessons.slice(0, 12), model: built.model, usage: r.usage || {}, error,
} } }];
