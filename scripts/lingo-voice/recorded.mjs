// Recorded mode: Lingo never speaks live. Every word she says is a recording made once per
// product and voice; Gemini Live only listens and picks which recordings to play (say tool).
// Each reply runs in a fresh Gemini session with the call so far passed as short text, so the
// customer's audio is billed once instead of again on every reply.

import { TOOLS } from "./persona.mjs";
import { callLines } from "./saver.mjs";

const money = (n) => `Rs. ${Number(n).toLocaleString("en-LK")}`;
const PACKS = ["එක", "දෙක", "තුන", "හතර", "පහ"];

export function recordedLines(who) {
  const p = who.product;
  const base = callLines(who).filter((l) => !["ask_name_address", "ask_quantity"].includes(l.id));
  const totals = PACKS.map((w, i) => {
    const q = i + 1;
    const total = p.price * q + p.delivery_fee;
    return {
      id: `total_${q}`,
      gist: `${q} pack${q > 1 ? "s" : ""}: total with delivery ${money(total)}, cash on delivery, "is that right?"`,
      text: `එහෙනම් pack ${w}යි. Delivery එක්කම මුළු ගාන රුපියල් ${total}යි. Cash on delivery. හරිද?`,
    };
  });
  return [
    ...base,
    { id: "ask_quantity", gist: "how many packs would you like?", text: "හරි. ඔයාට pack කීයක් ඕනද?" },
    ...totals,
    { id: "ask_name_address", gist: "please tell me your name and full address (house number, road, town)", text: "හරි. ඔයාගේ නමයි, ගෙදර address එකයි කියන්න පුළුවන්ද? ගෙදර අංකය, පාර, නගරය එක්කම." },
    { id: "address_more", gist: "please also tell me the house number and the road", text: "ගෙදර අංකයයි, පාරේ නමයි කියන්න පුළුවන්ද?" },
    { id: "address_noted", gist: "okay, I've written down your name and address", text: "හරි, ඔයාගේ නමයි address එකයි මම ලියාගත්තා." },
    { id: "phone_other", gist: "okay, tell me the number the courier should call", text: "හරි. Courier එකට call කරන්න ඕන number එක කියන්න." },
    { id: "delivery_when", gist: "when will it come: the courier calls before delivering", text: "කුරියර් එකෙන් පාර්සල් එක ගේන්න කලින් ඔයාට කෝල් එකක් දෙයි." },
    { id: "callback_ok", gist: "okay, I'll call you back then; thank you", text: "හරි, එහෙනම් ඒ වෙලාවට ආයෙත් කෝල් කරන්නම්. ස්තූතියි!" },
    { id: "repeat_please", gist: "sorry, I didn't catch that; please say it again", text: "සමාවෙන්න, මට හරියට ඇහුණේ නෑ. ආයෙත් කියන්න පුළුවන්ද?" },
    { id: "team_callback", gist: "someone from our team will call you about that", text: "ඒ ගැන අපේ team එකෙන් කෙනෙක් ඔයාට කෝල් කරලා කියයි." },
    { id: "ok", gist: "okay (short acknowledgement)", text: "හරි." },
  ];
}

export function recordedPrompt({ shop, customer, phone, product: p, others, lines }) {
  return `You are Lingo, the phone assistant of ${shop} (Ayurvedic and herbal products, cash on delivery only). You phoned ${customer || "the customer"} on ${phone || "their number"}; minutes ago they filled a Facebook form about ${p.name}. Goal: answer their questions and take the order.

YOU CANNOT SPEAK. You talk only by calling say(lines) with recorded line ids; they play in order in your voice. Never produce speech. Each turn: one say(...) with 1-3 lines, plus save_order or end_call when needed. When the customer gives a name, address or number, also put it in say's heard note exactly.

LINES:
${lines.map((x) => `- ${x.id}: ${x.gist}`).join("\n")}

FLOW: the greeting has already played. Questions: the matching lines (several if they asked several things). Ready to order: ask_quantity (skip it if they already said how many; "එකක්" = 1), then total_N, then on yes ask_name_address. Missing house number or road: address_more. With name and full address: address_noted + ask_phone_ok. Yes: save_order with phone ${phone || "their number"}, then say(order_thanks), then end_call(ordered). Another number: phone_other, then save_order with it.
Didn't understand: repeat_please. Anything no line covers: team_callback. First "no" or too expensive: price_objection. Second "no": goodbye_no, then end_call(not_interested). Busy: callback_ask; when they give a time: callback_ok, then end_call(call_back). Wrong person: wrong_number, then end_call(wrong_number). Asked if you're a person: ai_disclosure. Angry, a complaint or a serious health worry: team_callback, then end_call(needs_human). save_order uses the name, address and phone exactly as the customer said them, in English letters.

PRODUCT ${p.product_id}: ${p.name}. ${p.about_en} ${money(p.price)} a pack, delivery ${money(p.delivery_fee)}.${others.length ? `\nOther products (only if asked; team_callback): ${others.map((o) => o.name).join("; ")}.` : ""}`;
}

export function recordedTools(lines) {
  const t = structuredClone(TOOLS);
  t[0].functionDeclarations.unshift({
    name: "say",
    description: "Play recorded lines in your voice, in order. This is the only way you can talk.",
    parameters: {
      type: "OBJECT",
      properties: {
        lines: { type: "ARRAY", items: { type: "STRING", enum: lines.map((x) => x.id) } },
        heard: { type: "STRING", description: "Only when the customer gave a name, address or number: note it exactly, in English letters." },
      },
      required: ["lines"],
    },
  });
  return t;
}
