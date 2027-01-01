// Lami's brain: what he may never say, how he reads the AI's answer, and what he does without AI.
//   node scripts/test-lami-brain.mjs
import { registerHooks } from "node:module";
// The app's files import each other without ".ts"; node needs it.
registerHooks({ resolve: (s, c, next) => next(/^\.\.?\//.test(s) && !/\.[a-z]+$/.test(s) ? `${s}.ts` : s, c) });

const dir = "../apps/panels/lib/lami/brain/";
const G = await import(`${dir}guard.ts`), R = await import(`${dir}read.ts`), P = await import(`${dir}prompts.ts`), Q = await import(`${dir}quick.ts`), { defaultBrain } = await import(`${dir}types.ts`);
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`  ${c ? "✓" : "✗ FAILED:"} ${m}`); };

const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222", C = "33333333-3333-4333-8333-333333333333";
const shop = { name: "Test Shop", about: "Gifts", phone: "077 000 0001" };
const brain = { ...defaultBrain(), delivery: "Island-wide delivery Rs 350. 2 to 3 days.", never_say: "cheap, dear" };
const products = [{ id: A, name: "Juice blender", price: "3,450", facts: "USB charging, 400 ml" }, { id: B, name: "Dancing cactus", price: "1990", facts: "Repeats your voice" }, { id: C, name: "Joint pain oil", price: "2500", facts: "Herbal oil for pain" }];
const faqs = [{ question: "Do you have a shop we can visit?", answer: "We are online only, but we deliver to your door." }];
const f = { shop, brain, products, faqs, customer: "0771234567" };
const answer = (o) => ({ reply: "", intent: "other", product_id: null, heat: 0, needs_you: false, why: "", lang: "en", memo: "", order: null, ...o });

console.log("Money and numbers");
ok(G.wrongIn("It's Rs 3,450 😊", f).length === 0, "the real price is fine");
ok(G.wrongIn("Two are Rs 6900, with delivery Rs 7,250", f).length === 0, "two pieces, with delivery, is fine");
ok(G.wrongIn("Special price today Rs 2,999!", f).includes("price"), "an invented price is stopped");
ok(G.wrongIn("මිල රු. 1500 යි", f).includes("price"), "an invented price in Sinhala is stopped");
ok(G.wrongIn("Delivery is 350/=", f).length === 0, "the delivery fee is fine");
ok(G.wrongIn("Call us on 077 000 0001", f).length === 0 && G.wrongIn("Call +94770000001", f).length === 0, "the shop's own number is fine, in any form");
ok(G.wrongIn("Is 077 123 4567 your number?", f).length === 0, "the customer's own number is fine");
ok(G.wrongIn("Call 071 999 8888", f).includes("phone"), "an unknown phone number is stopped");
ok(G.wrongIn("See www.cheap-shop.lk", f).includes("link"), "an unknown link is stopped");

console.log("Words");
ok(G.wrongIn("This oil cures your pain", f).includes("claim") && G.wrongIn("වේදනාව සුව කරනවා", f).includes("claim"), "a promise to cure is stopped, in both languages");
ok(G.wrongIn("Yes dear, we have it", f).includes("never_say") && !G.wrongIn("A dearly loved gift", f).length, "the owner's forbidden words are stopped, whole words only");
ok(G.langOf("meka kiyada?") === "sg" && G.langOf("මේක කීයද?") === "si" && G.langOf("How much?") === "en" && G.langOf("விலை என்ன?") === "ta", "Singlish, Sinhala, English and Tamil are told apart");

console.log("Health on WhatsApp");
ok(G.isHealth(products[2]) && !G.isHealth(products[0]) && !G.isHealth(products[1]), "the pain oil is health, the blender and the toy are not");
ok(!["8.5 inch LCD writing tablet", "Kids drawing tablet", "Android tablet", "Tablet cover", "Wall paint set"].some((name) => G.isHealth({ name, facts: "" })), "a writing tablet, a tablet cover and paint are not medicine");
ok(["Joint pain tablets", "Herbal capsules", "Vitamin C tablets for kids", "Pain relief balm"].every((name) => G.isHealth({ name, facts: "" })), "real tablets, capsules and balms are still health products");
ok(G.healthAsked("whatsapp", brain, products, "joint pain oil eka kiyada?"), "asking about the oil on WhatsApp is noticed");
ok(!G.healthAsked("facebook", brain, products, "joint pain oil price?") && !G.healthAsked("whatsapp", brain, products, "blender eka kiyada?"), "not on Facebook, and not for the blender");
ok(!G.healthAsked("whatsapp", { ...brain, health_block: false }, products, "joint pain oil"), "the owner's setting can turn it off");
for (const l of ["si", "sg", "en", "ta"]) ok(G.healthReply(l, shop).includes("077 000 0001") && !/2,?500|oil|pain/i.test(G.healthReply(l, shop)), `the ${l} answer has the phone number and sells nothing`);
const wa = P.replyPrompt({ shop, brain, products, faqs, offers: [], channel: "whatsapp", chat: [{ who: "customer", text: "hi" }], customer: { name: "", phone: "", address: "" }, memo: "", product_id: null });
const inWords = (...said) => JSON.parse(P.replyPrompt({ shop, brain, products, faqs, offers: [], channel: "whatsapp", chat: said.map(([who, text]) => ({ who, text })), customer: { name: "", phone: "", address: "" }, memo: "", product_id: null }).user).ANSWER_IN;
ok(G.englishLetters("Delivery ekata Rs 450ක් ekathu wenawa 😊", "sg") === "Delivery ekata Rs 450k ekathu wenawa 😊" && G.englishLetters("Rs 1,700යි", "si") === "Rs 1,700යි", "a Sinhala ending that slips into Singlish is written in English letters");
ok(inWords(["customer", "Dancing cactus toy keeyada?"]).startsWith("Singlish"), "a Singlish question gets a Singlish answer");
ok(inWords(["customer", "මේක කීයද?"], ["lami", "Rs 1,700 යි"], ["customer", "I want 2. Name Nimal, 12 Temple Road, Kandy"]).startsWith("simple English"), "the customer changes to English: so does Lami");
ok(inWords(["customer", "මේක කීයද?"], ["lami", "Rs 1,700 යි"], ["customer", "ok"], ["customer", "0771234567"]).startsWith("Sinhala"), "a phone number or ok doesn't change the language");
ok(!JSON.parse(wa.user).PRODUCTS.some((p) => p.id === C) && JSON.parse(wa.user).PHONE_ONLY_PRODUCTS[0] === "Joint pain oil", "the AI never gets the oil's price or facts on WhatsApp");

console.log("Hand over and orders");
const human = G.checkAnswer(answer({ reply: "Sorry about that!" }), f, "I want a refund now");
ok(human.needs_you && human.why === "human", "a refund always goes to the owner");
ok(G.checkAnswer(answer({ reply: "Only Rs 999" }), f, "price?").needs_you && G.checkAnswer(answer({ reply: "Only Rs 999" }), f, "price?").reply === "", "a wrong price is never sent, and not offered to the owner either");
const full = { ready: true, product_id: A, qty: 2, name: "Test Buyer", phone: "077 123 4567", address: "12 Test Road, Kandy" };
ok(G.checkAnswer(answer({ order: full }), f, "yes").order.ready, "a full order is ready");
ok(!G.checkAnswer(answer({ order: { ...full, address: "" } }), f, "yes").order.ready, "no address: not ready, whatever the AI says");
ok(!G.checkAnswer(answer({ order: { ...full, phone: "12345" } }), f, "yes").order.ready, "a wrong phone number: not ready");
ok(!G.checkAnswer(answer({ order: { ...full, product_id: "44444444-4444-4444-8444-444444444444" } }), f, "yes").order.ready, "a product the shop doesn't have: not ready");
ok(G.checkAnswer(answer({ order: full }), { ...f, brain: { ...brain, take_orders: false } }, "yes").order === null, "orders switched off: no order");

console.log("Comments");
ok(G.commentRule("call me 0771112223", brain) === "phone" && G.commentRule("visit www.x.lk", brain) === "link" && G.commentRule("nice!", brain) === null, "phone numbers and links are hidden by rule");
const bad = G.checkComment({ mood: "bad", hide: false, reply: "Sorry, please message us", private_text: "", needs_you: true, reason: "" }, f);
ok(bad.needs_you && !bad.hide, "an honest complaint is shown to the owner, not hidden");
ok(G.checkComment({ mood: "spam", hide: true, reply: "", private_text: "", needs_you: false, reason: "" }, { ...f, brain: { ...brain, comment_rules: { ...brain.comment_rules, hide_rude: false } } }).needs_you, "hiding switched off: the owner decides");

console.log("Reading the AI");
ok(R.readAnswer('```json\n{"reply":"Hi","intent":"greeting","heat":20}\n```', "hi")?.reply === "Hi", "an answer inside a code block is read");
ok(R.readAnswer("Sorry, I can't", "hi") === null && R.readAnswer('{"reply": 5}', "hi") === null, "a broken answer is no answer");
const days = ["2027-01-01", "2027-01-02"];
const one = (day, x = {}) => ({ day, format: "post", topic: "product", product_id: A, title: "T", idea: "I", why: "W", ...x });
const plan = R.readPlan(JSON.stringify({ plan: [one(days[0]), one(days[0]), one(days[1], { product_id: "44444444-4444-4444-8444-444444444444" }), one("2027-05-05"), one(days[1], { format: "story" })] }), days, 1, 0, [A, B]);
ok(plan.length === 2 && plan[1].product_id === null, "a plan keeps one post a day, only the asked days, only real products");
const talk = R.readTalk(JSON.stringify({ text: "Sure", steps: [{ do: "plan_week" }, { do: "delete_everything" }, { do: "set", key: "replies", value: "auto" }, { do: "set", key: "live_sending", value: "on" }, { do: "open", page: "https://evil.example" }] }));
ok(talk.steps.length === 2, "only the allowed steps are offered");

console.log("Without AI");
const quick = (t, current = null) => Q.quickAnswer(t, { shop, brain, products: products.slice(0, 2), faqs, current });
ok(quick("blender eka kiyada?").reply.includes("3,450") && quick("blender eka kiyada?").product_id === A, "the price of the product they asked about");
ok(quick("කීයද?", B).reply.includes("1990"), "the price of the product they were talking about");
ok(quick("do you have a shop to visit?").reply.startsWith("We are online only"), "a taught answer");
ok(quick("can I pay with crypto coins") === null, "something unknown: no guess");
const night = new Date("2027-01-01T18:00:00Z"); // 23:30 in Sri Lanka
ok(!G.openNow({ always: false, from: "09:00", to: "20:00" }, night) && G.openNow({ always: false, from: "20:00", to: "02:00" }, night), "shop hours use Sri Lanka time, also over midnight");
console.log("👍 and 👎");
{
  const T = await import(`${dir}../taste.ts`), look = { world: "paper", scene: "A paper kitchen", colours: ["#ff0000", "#220000", "#ffffff"], letters: "round", tone: "vivid", idea: "secret" };
  const row = (v, why = [], x = {}) => ({ rating: { v, why }, look: { ...look, ...x }, headline: "H" });
  ok(T.voteOf({ v: 5 }) === null && T.voteOf(null) === null && T.voteOf({ v: -1, why: ["busy", "clear", "<b>"] }).why.join() === "busy", "only real votes with known reasons count");
  ok(T.tasteOf([]) === null, "no votes: nothing changes");
  ok(T.tasteOf([row(1)]).worlds.paper === 1 && T.tasteOf([row(-1)]).worlds.paper === -1, "a vote without a reason is about the whole style");
  const c = T.tasteOf([row(-1, ["colours"])]);
  ok(c.worlds.paper === undefined && c.colours.join() === "#ff0000", "'the colours' never blames the style");
  const d = T.tasteOf([row(-1, ["letters", "idea", "busy"]), row(1, ["letters"], { letters: "slant" })]);
  ok(d.letters.round === -1 && d.letters.slant === 1 && d.ideas.secret === -1 && d.better.join() === "busy", "letters, idea and 'too much' are learned one by one");
  ok(!T.tasteOf([...Array.from({ length: 12 }, () => row(1)), row(-1, ["busy"])]).better.length, "an old mistake is forgotten after 12 new votes");
  const many = T.tasteOf(Array.from({ length: 40 }, () => row(-1)));
  ok(many.not.length === 3 && JSON.stringify(many).length < 1500, "40 votes still make a short note, so a post costs the same");
  ok(T.tasteOf([{ rating: { v: 1, why: [] }, look: null, headline: "" }]).loved.length === 0, "a very old picture without a note is no problem");
  const crowd = (n, shops, v) => Array.from({ length: n }, (_, i) => ({ shop_id: `s${i % shops}`, rating: { v, why: [] }, look }));
  ok(T.weakLooks(crowd(30, 2, -1)).length === 0 && T.weakLooks(crowd(9, 9, -1)).length === 0 && T.weakLooks(crowd(12, 3, -1)).join() === "paper" && T.weakLooks([...crowd(6, 3, -1), ...crowd(6, 3, 1)]).length === 0, "other shops count only together: 10 votes from 3 shops");
  ok(!JSON.stringify(T.tasteOf([], ["paper"])).includes("s1"), "no other shop's name or picture is ever in it");
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
