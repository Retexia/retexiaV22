/**
 * What Lami asks about a business, and what each detailed design needs to know. Shared by the pages, the server and the tests.
 * The design names are the same as in scripts/lami-designs.mjs (n8n compares them exactly).
 */
export type Two = { en: string; si: string };

export const KINDS = {
  food: { en: "Food", si: "කෑම", eg: { en: "Restaurant, bakery, home food", si: "රෙස්ටුරන්ට්, බේකරි, ගෙදර කෑම" }, goals: ["orders", "messages", "visits", "brand"], asks: ["famous", "packs", "hours", "special", "points"], delivery: true },
  classes: { en: "Classes", si: "පන්ති", eg: { en: "Tuition, courses, training", si: "ටියුෂන්, පාඨමාලා, පුහුණුව" }, goals: ["students", "messages", "brand"], asks: ["subject", "grade", "medium", "teacher", "title", "time", "start", "length", "points"], delivery: false },
  shop: { en: "Product shop", si: "බඩු කඩේ", eg: { en: "Gifts, gadgets, home things", si: "තෑගි, ගැජට්, ගෙදර බඩු" }, goals: ["orders", "messages", "visits", "brand"], asks: ["famous", "warranty", "special", "points"], delivery: true },
  beauty: { en: "Beauty", si: "රූපලාවණ්‍ය", eg: { en: "Salon, spa, make-up", si: "සැලෝන්, ස්පා, මේකප්" }, goals: ["messages", "visits", "brand"], asks: ["services", "hours", "special", "points"], delivery: false },
  fashion: { en: "Fashion", si: "ඇඳුම්", eg: { en: "Clothes, shoes, jewellery", si: "ඇඳුම්, සපත්තු, ආභරණ" }, goals: ["orders", "messages", "visits", "brand"], asks: ["famous", "sizes", "material", "warranty", "points"], delivery: true },
  services: { en: "Services", si: "සේවා", eg: { en: "Repairs, building, cleaning", si: "රිපෙයාර්, ඉදිකිරීම්, පිරිසිදු කිරීම්" }, goals: ["messages", "visits", "brand"], asks: ["services", "area", "hours", "points"], delivery: false },
  travel: { en: "Travel and study", si: "සංචාර සහ අධ්‍යාපනය", eg: { en: "Tours, visas, study abroad", si: "චාරිකා, වීසා, පිටරට අධ්‍යාපනය" }, goals: ["messages", "visits", "brand"], asks: ["places", "start", "length", "points"], delivery: false },
  maker: { en: "My own brand", si: "මගේම බ්‍රෑන්ඩ් එක", eg: { en: "I make it and sell it", si: "මම හදලා විකුණනවා" }, goals: ["orders", "messages", "brand"], asks: ["how", "sold", "points"], delivery: true },
  other: { en: "Something else", si: "වෙන දෙයක්", eg: { en: "Tell me in your words", si: "ඔයාගේ වචනෙන් කියන්න" }, goals: ["orders", "messages", "visits", "brand"], asks: ["famous", "hours", "area", "points"], delivery: true },
} as const satisfies Record<string, { en: string; si: string; eg: Two; goals: readonly string[]; asks: readonly string[]; delivery: boolean }>;
export type Kind = keyof typeof KINDS;
export const KIND_KEYS = Object.keys(KINDS) as [Kind, ...Kind[]];

/** `label` is the small English line printed above the phone number. */
export const GOALS = {
  orders: { en: "More orders", si: "තව ඕඩර්", label: "ORDER NOW" },
  messages: { en: "More calls", si: "තව කෝල්", label: "CALL NOW" },
  students: { en: "More students", si: "තව ළමයි", label: "JOIN NOW" },
  visits: { en: "More people at my place", si: "තැනට එන අය වැඩි කරගන්න", label: "CALL US" },
  brand: { en: "People know my name", si: "මගේ නම හැමෝම දැනගන්න", label: "CALL US" },
} as const;
export type Goal = keyof typeof GOALS;
export const GOAL_KEYS = Object.keys(GOALS) as [Goal, ...Goal[]];

export const BUYERS = {
  mothers: { en: "Mothers", si: "අම්මලා" }, fathers: { en: "Fathers", si: "තාත්තලා" }, parents: { en: "Parents of school children", si: "පාසල් යන ළමයින්ගේ දෙමව්පියෝ" }, young: { en: "Young people", si: "තරුණ අය" },
  students: { en: "Students", si: "ශිෂ්‍යයෝ" }, working: { en: "Working people", si: "රස්සා කරන අය" }, couples: { en: "Couples", si: "ජෝඩු" }, older: { en: "Older people", si: "වයසක අය" }, businesses: { en: "Other businesses", si: "වෙන ව්‍යාපාර" }, everyone: { en: "Everyone", si: "හැමෝම" },
} as const;
export type Buyer = keyof typeof BUYERS;
export const BUYER_KEYS = Object.keys(BUYERS) as [Buyer, ...Buyer[]];

/** Every question. `say` is the short English name the writer sees. */
export const ASKS = {
  famous: { say: "Famous for", en: "What are you famous for?", si: "ඔයාලා නම් දරලා තියෙන්නේ මොකටද?", hint: { en: "The thing people come back for", si: "මිනිස්සු ආයෙත් එන්නේ මේකට" } },
  packs: { say: "Packs and prices", en: "Packs or menu, with prices", si: "පැක් හරි මෙනු එක, මිලත් එක්ක", hint: { en: "Lunch for 1: Rs 450\nFamily pack for 4: Rs 1,600", si: "එක්කෙනෙක්ට දවල් කෑම: රු. 450\n4 දෙනෙක්ට පවුලේ පැක්: රු. 1,600" }, long: true },
  hours: { say: "Open", en: "When are you open?", si: "විවෘත වෙලාවල්", hint: { en: "Every day, 10 am to 9 pm", si: "හැමදාම, උදේ 10 සිට රෑ 9 දක්වා" } },
  special: { say: "Special now", en: "Anything special right now?", si: "දැන් විශේෂ දෙයක් තියෙනවද?", hint: { en: "Only on weekends", si: "සති අන්තයේ විතරයි" } },
  subject: { say: "Subject", en: "Subject or course", si: "විෂය හරි පාඨමාලාව", hint: { en: "Science", si: "විද්‍යාව" } },
  grade: { say: "Grade or level", en: "Grade or level", si: "ශ්‍රේණිය හරි මට්ටම", hint: { en: "Grade 11, O/L", si: "11 ශ්‍රේණිය, O/L" } },
  medium: { say: "Medium", en: "Medium", si: "මාධ්‍යය", hint: { en: "Sinhala medium", si: "සිංහල මාධ්‍යය" } },
  teacher: { say: "Teacher", en: "Teacher's name", si: "ගුරුවරයාගේ නම", hint: { en: "As it should be on the post", si: "පෝස්ට් එකේ යන්න ඕන විදිහට" } },
  title: { say: "Teacher's title", en: "Title or qualification", si: "තනතුර හරි සුදුසුකම", hint: { en: "BSc. Only if it is true", si: "BSc. ඇත්ත නම් විතරක්" } },
  time: { say: "Days and times", en: "Days and times", si: "දවස් සහ වෙලාවල්", hint: { en: "Sunday 1.00 pm to 4.00 pm", si: "ඉරිදා ප.ව. 1.00 සිට 4.00" } },
  start: { say: "Starts", en: "Next starting date", si: "ඊළඟට පටන් ගන්න දවස", hint: { en: "February 6", si: "පෙබරවාරි 6" } },
  length: { say: "How long", en: "How long is it?", si: "කොච්චර කාලයක්ද?", hint: { en: "6 months", si: "මාස 6ක්" } },
  services: { say: "Services", en: "Your services, with prices if you like", si: "ඔයාගේ සේවා, කැමති නම් මිලත් එක්ක", hint: { en: "Hair cut: Rs 800\nBridal: ask us", si: "කොණ්ඩේ කපන්න: රු. 800\nමනාල ඇඳුම්: අහන්න" }, long: true },
  area: { say: "Area", en: "Where do you work?", si: "වැඩ කරන පැති", hint: { en: "Colombo and Gampaha", si: "කොළඹ සහ ගම්පහ" } },
  warranty: { say: "Warranty or exchange", en: "Warranty or exchange", si: "වගකීම හරි මාරු කිරීම", hint: { en: "Exchange within 7 days", si: "දවස් 7ක් ඇතුළත මාරු කරන්න පුළුවන්" } },
  sizes: { say: "Sizes and colours", en: "Sizes and colours", si: "සයිස් සහ පාට", hint: { en: "S to XXL, 4 colours", si: "S සිට XXL, පාට 4ක්" } },
  material: { say: "Material", en: "What is it made of?", si: "හදලා තියෙන්නේ මොනවයින්ද?", hint: { en: "100% cotton", si: "100% කපු" } },
  places: { say: "Countries or places", en: "Countries or places", si: "රටවල් හරි තැන්", hint: { en: "Japan, Australia", si: "ජපානය, ඔස්ට්‍රේලියාව" } },
  how: { say: "How it is made", en: "How do you make it?", si: "හදන්නේ කොහොමද?", hint: { en: "By hand, in small batches", si: "අතින්, ටික ටික" } },
  sold: { say: "Where to buy", en: "Where can people buy it?", si: "ගන්න පුළුවන් කොහෙන්ද?", hint: { en: "Shops in Kandy, and by phone", si: "නුවර කඩවල් වලින් සහ ෆෝන් එකෙන්" } },
  points: { say: "True good things", en: "3 true good things about you", si: "ඔයාලා ගැන ඇත්ත හොඳ දේවල් 3ක්", hint: { en: "We answer the phone fast\nWe are a family business\nYou can see it before you pay", si: "ෆෝන් එකට ඉක්මනට උත්තර දෙනවා\nපවුලේ ව්‍යාපාරයක්\nබලලා සල්ලි දෙන්න පුළුවන්" }, long: true },
} as const satisfies Record<string, { say: string; en: string; si: string; hint: Two; long?: boolean }>;
export type AskKey = keyof typeof ASKS;
export const ASK_KEYS = Object.keys(ASKS) as [AskKey, ...AskKey[]];

export type Delivery = "no" | "town" | "island";
/** The rest of the answers have their own controls. */
export const PLAIN = ["delivery", "delivery_price", "address", "website"] as const;
export type Answers = Partial<Record<AskKey | (typeof PLAIN)[number], string>>;

/** The nine detailed designs, in Sinhala for now. `fits` = the kinds it was made for, best first. `asks` = what it shows. */
export const DESIGNS = [
  { value: "Food night", key: "feast", en: "Food night", si: "රස රෑ", fits: ["food"], asks: ["special"], good: { en: "One dish, big and tasty", si: "එක කෑමක්, ලොකුවට රසට" } },
  { value: "Bright burst", key: "burst", en: "Bright burst", si: "දීප්තිමත්", fits: ["shop", "food", "fashion", "maker", "other"], asks: ["special"], good: { en: "One product that must be seen", si: "කැපිලා පේන්න ඕන එක බඩුවක්" } },
  { value: "Price cards", key: "menu", en: "Price cards", si: "මිල කාඩ්", fits: ["food", "beauty", "services"], asks: ["packs", "services"], good: { en: "Packs, menus and price lists", si: "පැක්, මෙනු සහ මිල ලැයිස්තු" } },
  { value: "One big person", key: "star", en: "One big person", si: "ලොකුවට කෙනෙක්", fits: ["classes", "beauty", "services"], asks: ["subject", "grade", "medium", "time", "teacher", "title"], good: { en: "A teacher, artist or expert", si: "ගුරුවරයෙක්, කලාකරුවෙක්, විශේෂඥයෙක්" } },
  { value: "Colour wave", key: "wave", en: "Colour wave", si: "පාට රැල්ල", fits: ["classes", "shop", "fashion", "beauty", "other"], asks: ["subject", "grade", "start", "time", "teacher", "title"], good: { en: "Happy, loud and young", si: "සතුටුයි, තරුණයි, කැපිලා පේනවා" } },
  { value: "Clear offer", key: "panel", en: "Clear offer", si: "පැහැදිලි ඕෆර් එක", fits: ["services", "classes", "travel", "beauty", "other"], asks: ["points", "start", "time", "hours", "teacher"], good: { en: "Many details, still tidy", si: "විස්තර ගොඩක්, ඒත් පිළිවෙළයි" } },
  { value: "Big opportunity", key: "future", en: "Big opportunity", si: "ලොකු අවස්ථාව", fits: ["travel", "classes", "shop", "services"], asks: ["subject", "grade", "medium", "length", "places", "points"], good: { en: "Courses, travel, big dreams", si: "පාඨමාලා, සංචාර, ලොකු හීන" } },
  { value: "Family brand", key: "home", en: "Family brand", si: "ගෙදර බ්‍රෑන්ඩ් එක", fits: ["maker", "food", "shop"], asks: ["points", "how", "sold"], good: { en: "A pack people trust at home", si: "ගෙදරක විශ්වාස කරන පැක් එකක්" } },
  { value: "Photo frame", key: "frame", en: "Photo frame", si: "ෆොටෝ රාමුව", fits: ["services", "fashion", "beauty", "travel", "shop", "maker", "other"], asks: ["points", "hours", "area", "warranty"], good: { en: "Clean, calm and trusted", si: "පිරිසිදුයි, සන්සුන්, විශ්වාසයි" } },
] as const satisfies readonly { value: string; key: string; en: string; si: string; fits: readonly Kind[]; asks: readonly AskKey[]; good: Two }[];
export type DesignKey = (typeof DESIGNS)[number]["key"];
export const designOf = (value: string | null | undefined) => DESIGNS.find((d) => d.value === value) ?? null;

/** Not a design: Lami is the art director and invents a new look for every post (scripts/lami-designs.mjs). */
export const ANY_LOOK = "Let Lami choose";
/** Posts the art director makes: a picked design, or a new look every time. Sinhala for now. */
export const directed = (style: string, language: string) => language === "Sinhala" && (style === ANY_LOOK || Boolean(designOf(style)));
/** What a post starts with. Picked designs are the shop's taste, not a stencil, so every Sinhala post gets a new look. */
export const houseLook = (style: string, designs: readonly string[], language: string) => (language === "Sinhala" && (designs.length || designOf(style)) ? ANY_LOOK : lookFor(style, language));
/** Details that change from post to post. */
const NOW: readonly AskKey[] = ["special", "start", "time"];

/** Best designs for this kind first. */
export const designsFor = (kind: string) => {
  const place = (d: (typeof DESIGNS)[number]) => { const i = (d.fits as readonly string[]).indexOf(kind); return i < 0 ? 99 : i; };
  return [...DESIGNS].sort((a, b) => place(a) - place(b));
};
/** What this design shows and this kind of business has: "days and times" is for a class, not for a gift shop. */
export const asksFor = (value: string, kind: string): AskKey[] => {
  const d = designOf(value), own = (KINDS[kind as Kind] ?? KINDS.other).asks as readonly AskKey[];
  return (d ? (d.asks as readonly AskKey[]) : value === ANY_LOOK ? NOW : []).filter((k) => own.includes(k));
};

export type Pair = { product: string; name: string; design: string };
/** Products and fitting designs this shop has not put together yet. The owner's own picks come first, and every product gets a turn. */
export function pairsFor(items: { id: string; name: string }[], made: { product_id: string | null; style: string }[], profile: { kind: string; designs: string[] } | null, most: number): Pair[] {
  const kind = profile?.kind ?? "other", mine = profile?.designs ?? [];
  const looks = [...mine, ...designsFor(kind).filter((d) => (d.fits as readonly string[]).includes(kind) && !mine.includes(d.value)).map((d) => d.value)].filter((v) => designOf(v));
  const used = new Set(made.map((p) => `${p.product_id}|${p.style}`)), out: Pair[] = [];
  for (let round = 0; round < items.length; round++) for (const [i, design] of looks.entries()) {
    const item = items[(i + round) % items.length]!;
    if (out.length < most && !used.has(`${item.id}|${design}`)) out.push({ product: item.id, name: item.name, design });
  }
  return out;
}

/** The detailed designs are drawn in Sinhala for now. An English post keeps the simple looks. */
export const lookFor = (style: string, language: string) => (designOf(style) && language !== "Sinhala" ? "Let Lami choose" : style);

export type Profile = { shop_id: string; kind: Kind; goal: Goal | ""; buyers: Buyer[]; answers: Answers; colours: string[]; designs: string[] };

const flat = (s: string | undefined) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean).join("; ");
const isFree = (s: string) => /^(0+|free|නොමිලේ)$/i.test(s);

/** "HOME DELIVERY RS. 450": short, true, and only when there is delivery. */
export function deliveryLine(a: Answers): string {
  if (a.delivery !== "town" && a.delivery !== "island") return "";
  const price = (a.delivery_price ?? "").trim().replace(/^(rs\.?|lkr|රු\.?)\s*/i, "");
  const where = a.delivery === "island" ? "ISLAND-WIDE DELIVERY" : "HOME DELIVERY";
  return price && isFree(price) ? `FREE ${where}` : price ? `${where} RS. ${price.slice(0, 12)}` : a.delivery === "island" ? where : "DELIVERY AVAILABLE";
}

/** Everything the writer may use for one post. `post` = the owner's answers for this post only; they win over the setup answers. */
export function moreOf(p: Profile | null, about: string, style: string, post: Answers = {}) {
  const a: Answers = { ...(p?.answers ?? {}), ...post }, kind = p?.kind ?? "other", now = asksFor(style, kind), goal = p?.goal ? GOALS[p.goal] : null;
  const line = (k: AskKey): [string, string][] => (flat(a[k]) ? [[ASKS[k].say, flat(a[k])]] : []);
  return {
    kind: p ? KINDS[kind].en : "", goal: goal?.en ?? "", buyers: (p?.buyers ?? []).map((b) => BUYERS[b]?.en).filter(Boolean).join(", "), about,
    details: (KINDS[kind].asks as readonly AskKey[]).filter((k) => !now.includes(k)).flatMap(line), post: now.flatMap(line),
    order_label: goal?.label ?? "ORDER NOW", delivery_line: deliveryLine(a), website: (a.website ?? "").trim(), address_line: p?.goal === "visits" ? (a.address ?? "").trim() : "", colours: p?.colours ?? [], likes: p?.designs ?? [],
  };
}
