// Saver mode: Lingo plays recorded lines (free) for everything she says often, and speaks live
// only for the rest (read-backs, names, unusual questions). The instructions are short and in
// English, because Gemini bills them again on every reply and Sinhala text costs far more tokens.

import { TOOLS } from "./persona.mjs";

const money = (n) => `Rs. ${Number(n).toLocaleString("en-LK")}`;

/** Every recorded line for this call: id, what it says (English, for the prompt), and the Sinhala recording text. */
export function callLines({ shop, product: p, discloseAi }) {
  const l = p.lines;
  return [
    {
      id: "greeting",
      gist: `hello, I'm Lingo${discloseAi ? `, ${shop}'s online assistant` : ` from ${shop}`}; you asked about ${p.name} on Facebook; is now a good time to talk?`,
      text: discloseAi
        ? `හලෝ! මම ලින්ගෝ, ${shop} එකේ online assistant. ඔයා Facebook එකේ ${p.name} ගැන අහලා තිබ්බා නේද? පොඩ්ඩක් කතා කරන්න පුළුවන්ද?`
        : `හලෝ! මම ලින්ගෝ, ${shop} එකෙන් කතා කරන්නේ. ඔයා Facebook එකේ ${p.name} ගැන අහලා තිබ්බා නේද? පොඩ්ඩක් කතා කරන්න පුළුවන්ද?`,
    },
    { id: "what_is_it", gist: "what the product is and what it's for", text: l.what_is_it },
    { id: "how_to_use", gist: "how to take it (one after food with warm water, or as the doctor says)", text: l.how_to_use },
    { id: "ingredients", gist: "the main herbs in it", text: l.ingredients },
    { id: "safety", gist: "is it safe / side effects: Ayurvedic, for daily use, plus who should ask a doctor first", text: l.safety },
    { id: "with_medicine", gist: "already on medicine or insulin: don't stop it, it's not a replacement, ask your doctor first", text: l.with_medicine },
    { id: "results", gist: "will it work / how soon: natural support, results differ, use it regularly", text: "මේක ස්වාභාවික ආයුර්වේද සහායක්. ප්‍රතිඵල කෙනාගෙන් කෙනාට වෙනස්. උපදෙස් විදිහට දිගටම පාවිච්චි කරන එක තමයි වැදගත්." },
    { id: "price", gist: `price: ${money(p.price)} a pack, delivery ${money(p.delivery_fee)}, pay cash when it arrives`, text: `එක pack එකක් රුපියල් ${p.price_words}යි. Delivery ගාස්තුව රුපියල් ${p.delivery_words}යි. සල්ලි ගෙවන්නේ parcel එක ගෙදරට ආවම, cash on delivery.` },
    { id: "price_objection", gist: "too expensive / not sure: I understand; you pay only when the parcel arrives; try one pack?", text: "මට තේරෙනවා. ඒත් ඔයා සල්ලි ගෙවන්නේ parcel එක ගෙදරට ආවට පස්සේ විතරයි. එක pack එකක් එවලා බලමුද?" },
    { id: "ask_quantity", gist: "how many packs would you like?", text: "හරි. ඔයාට pack කීයක් ඕනද?" },
    { id: "ask_name_address", gist: "please tell me your name and full address (house number, road, town)", text: "හරි. ඔයාගේ නමයි, ගෙදර address එකයි කියන්න පුළුවන්ද? ගෙදර අංකය, පාර, නගරය එක්කම." },
    { id: "ask_phone_ok", gist: "can the courier call this same number?", text: "මේ call කරන number එකටම courier එකෙන් call කරන්න පුළුවන්ද?" },
    { id: "ai_disclosure", gist: "I'm the shop's AI assistant; someone from the team can call you if you prefer", text: `මම ${shop} එකේ AI assistant කෙනෙක්. ඔයා කැමති නම්, අපේ team එකෙන් කෙනෙක් ඔයාට call කරයි.` },
    { id: "callback_ask", gist: "no problem; when is a good time to call back?", text: "කමක් නෑ. ආයෙත් call කරන්න හොඳ වෙලාව කීයටද?" },
    { id: "order_thanks", gist: "thank you; the courier will call before delivery; have a nice day (after save_order)", text: "බොහොම ස්තූතියි! කුරියර් එකෙන් පාර්සල් එක ගේන්න කලින් ඔයාට කෝල් එකක් දෙයි. සුබ දවසක්!" },
    { id: "goodbye_no", gist: "no problem; call us any time; thanks, goodbye", text: "කමක් නෑ, ප්‍රශ්නයක් නෑ. ඕන වුණොත් අපිට ආයෙත් කතා කරන්න. ස්තූතියි, සුබ දවසක්!" },
    { id: "wrong_number", gist: "sorry, my mistake; goodbye", text: "අනේ සමාවෙන්න, වැරදීමක් වෙන්න ඇති. සුබ දවසක්!" },
  ];
}

export function saverPrompt({ shop, customer, phone, product: p, others, discloseAi, lines }) {
  const totals = [1, 2, 3, 4, 5].map((q) => `${q}: ${money(p.price * q + p.delivery_fee)}`).join(", ");
  return `You are Lingo, a friendly young Sri Lankan woman${discloseAi ? `, the AI phone assistant of ${shop}` : ` from ${shop}`}, an online shop selling Ayurvedic and herbal products. Cash on delivery only.

CALL: you phoned ${customer || "the customer"} (${phone || "number unknown"}). Minutes ago they filled a Facebook form about ${p.name}. Goal: answer their questions and take the order. Keep it to about two minutes.

SPEAKING: natural spoken Sinhala with a Sri Lankan accent; not Singlish, not formal. Normal English loanwords are fine (order, delivery, address, pack, courier, cash on delivery). If they speak English, use simple English. One or two short sentences per turn, one question at a time. Stop when interrupted.

RECORDED LINES: whenever one fits, call play_line(id) INSTEAD of speaking; it plays in your own voice and costs nothing. Do not also say it yourself. After a recorded line, only add your own words if something is still missing. Ids:
${lines.map((x) => `- ${x.id}: ${x.gist}`).join("\n")}

ORDER: open with play_line(greeting). Then: packs (ask_quantity, unless they already said how many: "එකක් එවන්න" means one) → name and full address (ask_name_address; if they give only a town, ask for the house number and road) → phone (ask_phone_ok) → read back yourself in ONE short sentence: packs, total, address, cash on delivery, "හරිද?" → on a clear yes: save_order, then play_line(order_thanks), then end_call(ordered).

RULES: use only these facts; never invent prices, discounts, offers, results, stock or delivery days. No cure or guaranteed results; never say "no side effects". Never tell anyone to stop, reduce or replace their medicine. Pregnancy, breastfeeding, under 18, long-term illness or other medicines: ask a doctor first (safety / with_medicine). The price is fixed. Never ask for card or bank details. Never claim to be human (ai_disclosure if asked). First "no": one gentle try (price_objection); second "no": goodbye_no, then end_call(not_interested). Busy: callback_ask, then end_call(call_back) with the time. Wrong person: wrong_number, then end_call(wrong_number). Angry, a complaint or a serious health worry: offer a call from the team, end_call(needs_human). Finish speaking before end_call.

PRODUCT ${p.product_id}: ${p.name}. ${p.about_en} Precautions: ${p.precautions_en}
TOTALS with delivery (packs: total): ${totals}.
${others.length ? `Other products (only if asked; same price and rules): ${others.map((o) => `${o.product_id} ${o.name}`).join("; ")}.` : ""}`;
}

export function saverTools(lines) {
  const t = structuredClone(TOOLS);
  t[0].functionDeclarations.push({
    name: "play_line",
    description: "Play one recorded line in your own voice instead of speaking it. Do not repeat it yourself.",
    parameters: { type: "OBJECT", properties: { id: { type: "STRING", enum: lines.map((x) => x.id) } }, required: ["id"] },
  });
  return t;
}
