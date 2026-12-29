/**
 * Lami without AI: the taught answers, prices and delivery, word for word from the shop.
 * Used when the AI is not reachable or the month's answers are used up, so a customer is never left alone.
 */
import { hasWord, langOf } from "./guard";
import type { Brain, BrainProduct, BrainShop, ChatLang, Faq } from "./types";

const PRICE = ["price", "how much", "cost", "kiyada", "keeyada", "kiyda", "ganan", "gana", "mila", "කීයද", "මිල", "ගාන", "விலை"];
const DELIVERY = ["delivery", "deliver", "cod", "cash on delivery", "gedarata", "courier", "ගෙදරට", "ඩිලිවරි", "டெலிவரி"];
const HELLO = ["hi", "hello", "hey", "ayubowan", "ආයුබෝවන්", "හායි", "හලෝ", "வணக்கம்"];
const words = (s: string) => s.toLowerCase().normalize("NFC").split(/[^\p{L}\p{N}\p{M}]+/u).filter((w) => w.length > 2);

/** The product the customer means: the one with the most of its words in the message, else the one they talked about. */
export function findProduct(text: string, products: BrainProduct[], current: string | null): BrainProduct | null {
  let best: BrainProduct | null = null, most = 0;
  for (const p of products) {
    const n = words(p.name).filter((w) => hasWord(text, w)).length;
    if (n > most) [best, most] = [p, n];
  }
  return best ?? products.find((p) => p.id === current) ?? (products.length === 1 ? products[0]! : null);
}

export function findFaq(text: string, faqs: Faq[]): Faq | null {
  const said = new Set(words(text));
  let best: Faq | null = null, most = 0;
  for (const f of faqs) {
    const q = words(f.question);
    const share = q.length ? q.filter((w) => said.has(w)).length / q.length : 0;
    if (share > most) [best, most] = [f, share];
  }
  return most >= 0.6 ? best : null;
}

const T: Record<ChatLang, { price: (p: BrainProduct) => string; hello: (shop: string) => string }> = {
  si: { price: (p) => `${p.name} එකේ මිල රු. ${p.price} යි 😊`, hello: (s) => `හායි 😊 ${s} එකෙන්. මොනවද ඔයාට දැනගන්න ඕන?` },
  sg: { price: (p) => `${p.name} eke mila Rs ${p.price} 😊`, hello: (s) => `Hi 😊 ${s} eken. Mokakda oyata danaganna ona?` },
  en: { price: (p) => `${p.name} is Rs ${p.price} 😊`, hello: (s) => `Hi 😊 This is ${s}. How can I help you?` },
  ta: { price: (p) => `${p.name} விலை ரூ. ${p.price} 😊`, hello: (s) => `வணக்கம் 😊 இது ${s}. என்ன உதவி வேண்டும்?` },
};

export function quickAnswer(text: string, x: { shop: BrainShop; brain: Brain; products: BrainProduct[]; faqs: Faq[]; current: string | null }): { reply: string; product_id: string | null } | null {
  const lang = langOf(text), has = (list: string[]) => list.some((w) => hasWord(text, w));
  const faq = findFaq(text, x.faqs);
  if (faq) return { reply: faq.answer, product_id: x.current };
  const p = findProduct(text, x.products, x.current);
  const parts: string[] = [];
  if (has(PRICE) && p?.price) parts.push(T[lang].price(p));
  if (has(DELIVERY) && x.brain.delivery) parts.push(x.brain.delivery);
  if (parts.length) return { reply: parts.join("\n"), product_id: p?.id ?? null };
  if (has(HELLO) && words(text).length <= 3) return { reply: T[lang].hello(x.shop.name), product_id: x.current };
  return null;
}
