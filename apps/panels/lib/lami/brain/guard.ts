/**
 * What Lami may never do, checked by code after every AI answer. The AI writes; this decides if it may go out.
 * Pure functions, tested by scripts/test-lami-brain.mjs.
 */
import type { Answer, Brain, BrainProduct, BrainShop, Channel, ChatLang, CommentAnswer, Faq } from "./types";

const norm = (s: string) => s.toLowerCase().normalize("NFC").replace(/\s+/g, " ").trim();
const digits = (s: string) => s.replace(/\D/g, "");

/** 077 123 4567, +94 77 123 4567 and 94771234567 are the same number. */
export const phoneKey = (s: string) => digits(s).replace(/^0094|^94(?=\d{9}$)|^0/, "").slice(-9);

export function hasPhone(text: string) {
  return (text.match(/\+?\d[\d\s.\-()]{7,}\d/g) ?? []).some((d) => digits(d).length >= 9);
}
export function hasLink(text: string) {
  return /(https?:\/\/|www\.|wa\.me\/|bit\.ly\/|\b[a-z0-9-]{2,}\.(com|lk|net|org|info|xyz|link|shop|store|online|site|me|io|co)(\/|\b))/i.test(text);
}
/** Whole words for English letters ("one" is not in "phone"), anywhere for Sinhala and Tamil. */
export function hasWord(text: string, word: string) {
  const t = norm(text), w = norm(word);
  if (!w) return false;
  if (/^[\p{Script=Latin}\d\s'-]+$/u.test(w)) return new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}])`, "u").test(t);
  return t.includes(w);
}

const SINGLISH = /\b(kiyada|keeyada|kiyda|ganan|mila|mage|mata|oya|oyata|eka|ekak|meka|ona|oney|puluwan|puluwanda|thiyenawa|thiyenawada|tiyenawada|tiyenawa|nadda|naha|nehe|ewanna|evanna|kohomada|karanna|karanawada|danna|dennam|wadda|hari|ada|heta|dawas|gedarata|salli|ganna|balanna|ayye|akke|machan|malli|nangi|kiyak|keeyak|keeyakda|kiyannako|kiyanna|ewannako|evannako|ewanawada|tiyeda|thiyeda|tiyenwda|kawada|kawadda|mokakda|mokada|monawada|kohenda|koheda|gannawa|ganne|gannam|nane|epa|mewa|eke|wage|lokuda|podi|baduwa|badu|ikmanata|ekada|wenne|wenawada|awe|aawe|kadila|kedila)\b/i;
export function langOf(text: string): ChatLang {
  if (/\p{Script=Sinhala}/u.test(text)) return "si";
  if (/\p{Script=Tamil}/u.test(text)) return "ta";
  return SINGLISH.test(text) ? "sg" : "en";
}

/** A Singlish answer keeps to English letters: the small Sinhala endings that slip in after a number or an English word are written out. */
const ENDINGS: [string, string][] = [["ක්", "k"], ["කට", "kata"], ["යි", " yi"], ["ට", "ta"], ["ක", "ka"], ["ත්", "th"], ["ද", "da"], ["න්", "n"]];
export function englishLetters(text: string, lang: ChatLang) {
  if (lang !== "sg" && lang !== "en") return text;
  return text.replace(/([A-Za-z0-9])([\u0D80-\u0DFF\u200D]{1,4})(?![\u0D80-\u0DFF\u200D])/g, (all, before: string, end: string) => {
    const hit = ENDINGS.find(([si]) => si === end);
    return hit ? before + hit[1] : all;
  });
}

/** Medicine, pain, slimming, vitamins: these are never sold on WhatsApp (Meta's rules), only by phone. */
const HEALTH = /\b(pain(?!t)|joint|arthrit|medicin|tablet|capsule|ayurved|herbal|supplement|vitamin|slimming|weight ?loss|fat ?burn|diabet|cholesterol|pressure relief|piles|gastri|detox|immunity|balm|ointment|syrup|remedy|sexual|libido|hair ?(loss|growth)|beard growth)\w*|වේදනා|බෙහෙත්|ඖෂධ|ආයුර්වේද|දියවැඩියා|කොලෙස්|හන්දි|අර්ශස්|කෙට්ටු|කැප්සියුල්|மருந்து|வலி/iu;
/** An LCD writing tablet or a tablet cover is not medicine. */
const NOT_MEDICINE = /\b(lcd|writing|drawing|graphics?|android|digital|doodle|sketch|learning|kids?)\s+(\w+\s+)?tablets?\b|\btablets?\s+(pc|computer|case|cover|stand|holder|screen)s?\b/giu;
const medical = (text: string) => HEALTH.test(text.replace(NOT_MEDICINE, " "));
export const isHealth = (p: { name: string; facts: string }) => medical(`${p.name} ${p.facts}`);
const CURE = /\b(cure[sd]?|heals?|treats?|guaranteed?|100% (safe|sure|results?)|no side effects?|permanent(ly)?|doctor (approved|recommended))\b|සුව (වෙනවා|කරනවා)|හොඳ වෙනවා ම|ස්ථිරවම/iu;

/** Every number that looks like money, as plain digits: "Rs 1,250/=" → 1250. */
export function money(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(/(?:(?:rs\.?|lkr|රු\.?|රුපියල්)\s*([\d,]+(?:\.\d+)?))|(?:([\d,]{3,}(?:\.\d+)?)\s*(?:\/=|\/-|rs\b|lkr\b|රු|රුපියල්))/giu)) {
    const n = Number((m[1] ?? m[2] ?? "").replace(/,/g, ""));
    if (n >= 10) out.push(n);
  }
  return out;
}
const numbers = (text: string) => [...text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, ""))).filter((n) => n >= 10);

export type Facts = { shop: BrainShop; brain: Brain; products: BrainProduct[]; faqs: Faq[]; customer?: string; offers?: string[] };

/** Why a text may not go out. Empty = fine. */
export function wrongIn(text: string, f: Facts): string[] {
  const why: string[] = [];
  const own = [f.shop.about, f.brain.address, f.brain.delivery, f.brain.payment, f.brain.returns, f.brain.extra, ...(f.offers ?? []), ...f.faqs.map((q) => `${q.question} ${q.answer}`), ...f.products.map((p) => p.facts)].join("\n");
  // Money: only the shop's own prices, 1 to 10 pieces, with or without a delivery fee the owner wrote.
  const prices = f.products.flatMap((p) => numbers(p.price)), fees = [0, ...numbers(f.brain.delivery)], known = new Set(numbers(own));
  const right = (n: number) => known.has(n) || prices.some((p) => fees.some((fee) => Array.from({ length: 10 }, (_, i) => p * (i + 1) + fee).includes(n)));
  if (money(text).some((n) => !right(n))) why.push("price");
  // Phone numbers: the shop's own, or the one the customer gave.
  const phones = new Set([f.shop.phone, own, f.customer ?? ""].flatMap((s) => (s.match(/\+?\d[\d\s.\-()]{7,}\d/g) ?? []).map(phoneKey)));
  if ((text.match(/\+?\d[\d\s.\-()]{7,}\d/g) ?? []).some((d) => digits(d).length >= 9 && !phones.has(phoneKey(d)))) why.push("phone");
  if (hasLink(text) && !hasLink(own)) why.push("link");
  if (CURE.test(text)) why.push("claim");
  if (f.brain.never_say.split(/[\n,]/).some((w) => w.trim().length > 1 && hasWord(text, w))) why.push("never_say");
  return why;
}

export const WHY: Record<string, { en: string; si: string }> = {
  price: { en: "I wasn't sure about a price.", si: "මිලක් ගැන මට ෂුවර් නෑ." },
  phone: { en: "It had a phone number I don't know.", si: "මම දන්නේ නැති අංකයක් තිබුණා." },
  link: { en: "It had a link you didn't give me.", si: "ඔයා දුන්නේ නැති ලින්ක් එකක් තිබුණා." },
  claim: { en: "It promised a health result.", si: "සෞඛ්‍ය ප්‍රතිඵලයක් පොරොන්දු වුණා." },
  never_say: { en: "It had a word you told me not to use.", si: "ඔයා එපා කියපු වචනයක් තිබුණා." },
  human: { en: "The customer needs a person.", si: "මේකට ඔයාම කතා කරන්න ඕන." },
  health: { en: "Health products are sold by phone only on WhatsApp.", si: "WhatsApp එකේ සෞඛ්‍ය නිෂ්පාදන විකුණන්නේ දුරකථනයෙන් විතරයි." },
  no_answer: { en: "I don't know this yet. Teach me and I'll remember.", si: "මේක මම තාම දන්නේ නෑ. කියලා දෙන්න, මම මතක තියාගන්නම්." },
};

/** On WhatsApp a health product is never offered: the customer gets the phone number, in their own language. */
export function healthReply(lang: ChatLang, shop: BrainShop) {
  const p = shop.phone;
  return {
    si: `මේ product එක ගැන විස්තර අපි දෙන්නේ call එකකින් 😊 ${p} අංකයට කතා කරන්න.`,
    sg: `Me product eka gana wisthara api denne call ekakin 😊 ${p} number ekata katha karanna.`,
    en: `We share details about this product by phone 😊 Please call us on ${p}.`,
    ta: `இந்த பொருள் பற்றி தொலைபேசியில் சொல்கிறோம் 😊 ${p} க்கு அழைக்கவும்.`,
  }[lang];
}
export const healthAsked = (channel: Channel, brain: Brain, products: BrainProduct[], text: string, current?: string | null) =>
  channel === "whatsapp" && brain.health_block && products.some((p) => isHealth(p) && (p.id === current || p.name.split(/\s+/).filter((w) => w.length > 3).some((w) => hasWord(text, w))));

/** The AI's answer → what really happens: send it, or ask the owner first. */
export function checkAnswer(a: Answer, f: Facts, heard: string): Answer {
  const why = a.reply ? wrongIn(a.reply, f) : [];
  const human = f.brain.human_words.some((w) => hasWord(heard, w));
  const known = new Set(f.products.map((p) => p.id));
  const order = a.order && f.brain.take_orders ? { ...a.order, product_id: a.order.product_id && known.has(a.order.product_id) ? a.order.product_id : null, qty: Math.min(99, Math.max(1, Math.round(a.order.qty || 1))) } : null;
  // An order is ready only when all of it is really there. The AI's own "ready" is not enough.
  if (order) order.ready = Boolean(order.ready && order.product_id && order.name.trim().length > 1 && phoneKey(order.phone).length === 9 && order.address.trim().length > 7);
  return {
    ...a,
    reply: why.length ? "" : a.reply, // made-up words are thrown away: not sent, and not offered to the owner either
    product_id: a.product_id && known.has(a.product_id) ? a.product_id : null,
    heat: Math.min(100, Math.max(0, Math.round(a.heat || 0))),
    needs_you: a.needs_you || human || why.length > 0,
    why: human ? "human" : (why[0] ?? (a.needs_you ? a.why || "human" : "")),
    order,
  };
}

/** Comments: the owner's own rules first (no AI needed), then what the AI thought. */
export function commentRule(text: string, brain: Brain): string | null {
  const r = brain.comment_rules;
  if (r.hide_phones && hasPhone(text)) return "phone";
  if (r.hide_links && hasLink(text)) return "link";
  const word = r.hide_words.find((w) => hasWord(text, w));
  return word ? `word:${word}` : null;
}
export function checkComment(c: CommentAnswer, f: Facts): CommentAnswer {
  const why = [...wrongIn(c.reply, f), ...wrongIn(c.private_text, f)];
  const hide = c.hide && f.brain.comment_rules.hide_rude;
  return { ...c, hide, reply: why.length ? "" : c.reply, private_text: f.brain.comment_rules.private && !why.length ? c.private_text : "", needs_you: c.needs_you || why.length > 0 || (c.hide && !hide), reason: why[0] ?? c.reason };
}

/** Is the shop awake? Outside its hours Lami still answers; this is only for "we'll call you". */
export function openNow(hours: Brain["hours"], now = new Date()) {
  if (hours.always) return true;
  const t = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", hour: "2-digit", minute: "2-digit" }).format(now);
  return hours.from <= hours.to ? t >= hours.from && t < hours.to : t >= hours.from || t < hours.to;
}
