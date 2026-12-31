// Lami's nine detailed designs. How each one is laid out, which words it needs, and how the words should sound.
// Learned from the posts the owner showed on 1 January 2027: style only, no brand, words, photos or people from them.
// build-lami-n8n.mjs puts this file into the box "The picked design". It has no imports, so it runs in n8n as it is.
// The names (en) are the same as in apps/panels/lib/lami/options.ts.

const LETTERS = (script) => `LETTERING, the most important part. It must look like a Sri Lankan graphic designer set it by hand in Photoshop:
- Headline: extra-heavy modern Sinhala display letters, wide strokes, tight spacing, some corners cut sharp like a stencil. Lines are packed close and lock together like bricks. The most important word is much bigger than the rest.
- Any English word uses a heavy, modern English sans (like Poppins ExtraBold).${script ? " Only the text marked as the brush line is written in a loose, fast Sinhala brush script." : " No brush script and no handwriting anywhere."}
- Colour the words: main words in white or dark, the key word in the accent colour with a soft two-tone gradient. A thin clean shadow, no glow.
- Every Sinhala letter perfect: each vowel sign, al-lakuna, rakaransaya and yansaya exactly as written. Leave room for the signs above and below. Small text uses a clean, medium-weight Sinhala sans.`;
const CRAFT = `DESIGN CRAFT
- Clear order for the eye: 1 headline, 2 hero, 3 the details, 4 how to order. Everything sits on an invisible grid with equal margins. Nothing floats without a reason.
- The hero is a razor-sharp, professionally lit photo cut-out with a real shadow. It overlaps the panel or a shape a little, so the picture has depth. No letter is ever covered.
- Contact details are small, neat and perfectly aligned, with simple solid one-colour icons.
- Finished like an agency job: rich colour, clean edges, no empty dead areas, no clutter. All text at least 5% from the edges.
- If a place in the layout has no text in the list below, leave that place out. Never fill it with your own words.
- The hero appears ONCE. Never repeat the product, its box or a second copy of it anywhere.
- The words in brackets after each text only say where it goes. Never print them.
- If a price is listed, it is big and bold on a clean accent-coloured label or tag that touches the hero. The Rs or රු. part is smaller than the number.
- A logo that is only a name is set in plain clean letters. Never invent a symbol, year, slogan or extra words for it.
- Print ONLY the texts listed below, once each. No other words, letters, numbers, prices, watermarks, QR codes, stars, awards or app logos. No filler text and no letter-like marks anywhere, also not in the background.`;

export const DESIGNS = {
  feast: {
    en: "Food night",
    hero: "ONLY the food itself in a wide plate or bowl, photographed from a low front angle, piled high, fresh and glossy, every ingredient visible. No table, cutlery, people or room.",
    colours: "main = a deep appetising red, maroon or dark green that suits the dish; dark = almost black version of it; accent = warm golden yellow.",
    roles: { tag: "1 English word people use, such as Weekend, Special, New, Hot", kicker: "2-3 Sinhala words that continue the tag", script: "2-3 Sinhala words, warm, for the brush script", headline: "the dish name, 2-3 words, Sinhala first; an English word may stay in English", closing: "4-6 Sinhala words that say who makes it" }, brush: true,
    art: (c) => `LAYOUT (portrait ad for a restaurant)
- Background: a dim, warm restaurant at night, strongly blurred, amber lights. It fades to near black at the bottom, with a faint wrinkled plastic-wrap shine.
- A tall ${c.main} colour panel (soft gradient to ${c.dark}) stands behind the middle, from about 20% to 65% of the height, narrower than the picture.
- Logo tab: a small black tab with rounded bottom corners hangs from the top edge in the centre.
- Under it, centred over the panel: the tag on a tilted-free red pill with accent-yellow italic letters, and right after it the kicker in white. Below, the brush-script line, half white and half ${c.accent}. Below, the giant headline in two lines, white and ${c.accent}, with three small hand-drawn spark strokes at two corners.
- Hero: the food in a wide plate, huge, from edge to edge at 55% to 80% of the height, in front of the panel, steam-fresh, glossy, every ingredient sharp.
- Two fresh green leaves and one more real ingredient of this dish fly near the edges: one very big and blurred in the lower left corner, the others small and sharper. One thin white dashed line curves behind the plate.
- Under the plate, centred: the closing line in small white and ${c.accent} letters.
- Bottom strip on black: left, the order label with the phone number under it and a small ${c.accent} clipboard icon; right, the delivery line with a small ${c.accent} scooter icon.`,
  },
  star: {
    en: "One big person",
    hero: "ONLY the person: age, clothes, expression, what they hold. Waist up, facing us. If an image of the person is given, say 'the person in the photo, unchanged'. No room, no students.",
    colours: "main = very dark charcoal; dark = a deep wine, navy or green; accent = strong orange-yellow or another hot colour.",
    roles: { small_en: "the subject or service in English, 1 word", headline: "the subject or service in Sinhala, 1 word", under_en: "2 English words, such as Ordinary Level", pill: "the grade or group, such as 11 ශ්‍රේණිය", line: "medium or type, 2 words", time: "day and time, the Sinhala way, such as ඉරිදා ප.ව. 1.00 - 4.00", tagline: "5-8 Sinhala words, a promise that is a feeling, not a result", name: "the person's name in English capitals", title: "their title exactly as given" },
    art: (c) => `LAYOUT (square-feel portrait ad for one person)
- Background: a smooth studio wall in very dark grey that melts into deep ${c.dark} at the bottom, with one soft light behind the person. Very clean.
- Right side: the person, a real-looking Sri Lankan, waist up, big (from 8% of the height down to the bottom edge), calm confident smile, looking at us, soft studio light with a thin rim light. The lower part of the body melts into the dark.
- Left side, one tidy left-aligned column. From the top: the giant one-word Sinhala headline, custom-drawn: very wide, heavy, rounded-square letters with a yellow-to-${c.accent} gradient, letters joined and stretched so the word becomes a solid logo-like block. The small English word sits tucked into the gap on top of it in tall condensed white capitals, and the second small English line is tucked under its right end.
- Under it: a wide ${c.accent} gradient pill with one square corner, holding the grade in heavy dark letters.
- Then a small round ${c.accent} arrow icon with the medium line in ${c.accent}, a thin white line, the day and time in clean white letters in two lines, and another thin white line.
- Then the logo place, then the tagline in two small lines with one word in ${c.accent}.
- Then the name, very big in heavy white English capitals, running a little over the person's arm. The title small under it.
- At the bottom left a ${c.accent} gradient pill with a small white phone icon and the phone number.`,
  },
  panel: {
    en: "Clear offer",
    hero: "ONLY the person: age, smart clothes, confident expression and hand gesture, chest up. Then one short sentence: which quiet setting in black and white fades in behind them (never a famous or recognisable building).",
    colours: "main = one strong deep brand colour such as wine red, royal blue or emerald; dark = its much darker shade; accent = soft gold.",
    roles: { title_en: "what is sold, 2-3 English words", intro: "4-6 Sinhala words: a worry people have, answered. Its first word may be English", headline: "4-6 Sinhala words, the answer, spoken style, ends with !", points: "3-4 true points, each 2-4 words", date: "date and time or opening hours exactly as given", chip: "2 Sinhala words, a true extra such as the first day free", name: "the person or business name" },
    art: (c) => `LAYOUT (clean, bright corporate ad)
- Background: white to light silver with very fine flowing contour lines and faint diagonal light bands. A quiet setting that fits the service, in black and white, fades in softly behind the person. It is no famous or recognisable building. Two big quarter-circles in ${c.main} cut into the top right and the bottom left corners.
- Top left: a white rounded tab with a soft shadow for the logo.
- Under it: the English title in heavy dark ${c.main} capitals in two lines.
- Middle: one big ${c.main} to ${c.dark} gradient panel with very round corners, shaped like an L: its top right is cut out in a smooth curve so the person stands in the cut-out. Inside it, left: the intro in two lines, first word golden; the headline in two lines in heavy white Sinhala, much bigger. Inside it, right: the points as a neat list with tiny square arrow icons. At the bottom of the panel: the date line with a thin divider, and a bright red rounded chip with the extra.
- Person: a real-looking Sri Lankan professional, chest up, at the upper right, sharp cut-out, smart clothes in the brand colour (in a given photo: their own clothes), standing behind the panel's edge.
- Under the panel, centred: the name, first part heavy, second part light, in ${c.main}.
- Bottom: a long white rounded bar with the logo at the left and a ${c.main} block at the right with a phone icon and the phone number, big.`,
  },

  burst: {
    en: "Bright burst", brush: true,
    hero: "ONLY the food or product itself, big, on a plate or alone, seen slightly from above, fresh and sharp. No table, room or people.",
    colours: "main = a bright happy colour such as orange, that fits the business; dark = deep brown-maroon or dark charcoal for letters; accent = sunny yellow.",
    roles: { band: "2 English words that repeat on a tape across the picture, such as WEEKEND SPECIAL or NEW ARRIVAL, only if true", kicker: "2-3 Sinhala words, a playful lead-in, such as a question starter", headline: "what is sold, 1-2 Sinhala words", script: "1-2 Sinhala words that finish the question, such as කමුද? or ගමුද?" },
    art: (c) => `LAYOUT (bright, happy portrait ad)
- Background: a soft sunburst of very light grey and white rays from the centre. Behind the hero one wide slanted band in ${c.main} crosses the picture from edge to edge.
- Logo tab: a small black tab with rounded bottom corners hangs from the top edge in the centre.
- If there is tape text: one ${c.accent} tape strip runs across the picture under the logo at a slight angle, the text on it repeated three times, one word heavy, one word in brush letters.
- Hero: huge in the middle (30% to 62% of the height), sharp cut-out with a soft real shadow, breaking out over the band and the tape.
- Under the hero, centred: the kicker in dark grey; the headline gigantic in ${c.dark}, stencil-cut letters, almost the full width; the brush line under it in dark grey, slightly tilted.
- Food only: two or three fresh green leaves and one real ingredient fly near the edges, some very big and blurred, some small and sharp. If the hero is NOT food: no leaves, no chilli, no fruit; use three small soft blurred round shapes in ${c.main} instead.
- Bottom: one white rounded card with a thin border and a soft shadow. Inside it, left: a ${c.main} clipboard icon, the order label and the phone number. Right: a ${c.main} scooter icon and the delivery line.`,
  },
  menu: {
    en: "Price cards", ownPrices: true,
    hero: "ONLY the food in clay pots and bowls, or the products, 5 to 8 of them, seen from above at an angle, arranged close together, real Sri Lankan dishes.",
    colours: "main = an earthy warm colour such as terracotta, deep green or mustard; dark = a much darker shade; accent = golden yellow.",
    roles: { side_en: "2-3 English words, what the offer is, such as MONTHLY LUNCH PACKAGE", headline: "8-10 Sinhala words in 3 short lines, warm and spoken, tells the promise", card1: "first pack: a title and 2-3 lines with real prices, like 'Single Pack (1 person)', 'දවල් කෑම Rs. 450'", card2: "second pack in the same way, or [] if there is only one" },
    art: (c) => `LAYOUT (warm, tasteful menu poster)
- Background: one flat ${c.main} surface with a fine painted wood or paper texture and a soft light from the top.
- Top left: the logo, wide, with space around it.
- Under it, left-aligned: the headline in three tight lines, tall condensed retro Sinhala display letters with cut corners, in warm cream. All three lines have the same letter height.
- Along the left edge: the small English line runs vertically from bottom to top in clean white capitals.
- Middle: the price cards, side by side, cream paper texture, each with one large rounded top right corner. In each card: the title in ${c.main}, then the lines with thin dividers and a small flower-like line icon in front of each line. Prices line up neatly.
- Hero: a rich group of dishes fills the whole bottom third from edge to edge, overlapping the lower part of the cards, some cut by the edges, with deep natural shadows.
- Bottom left, over a dark soft shade: the delivery line between two thin lines, the phone number in ${c.accent} with a small phone icon.`,
  },
  wave: {
    en: "Colour wave",
    hero: "ONLY one person who enjoys it, or the product, holding or doing one simple thing that tells the story at once (a real object, never a blank card or board). Big real expression. No room.",
    colours: "main = a strong vivid colour such as purple, blue or pink; dark = the colour for the second text line, deep blue or black; accent = bright yellow or another strong opposite colour for the wave.",
    roles: { badge: "2-3 short lines in one string, who it is for, warm, such as '06 ශ්‍රේණියේ අපේ පුංචි අයට'", headline: "3 Sinhala words, one per line, a clever double meaning about the subject", day_top: "month or day, 1 word", day_big: "the date number, or a short word", day_more: "weekday and time, the Sinhala way, such as සෙනසුරාදා පෙ.ව. 9.00 - 11.00", subject: "what it is, 1-2 Sinhala words", name: "the teacher's or business name", title: "their title exactly as given" },
    art: (c) => `LAYOUT (bold two-colour ad)
- Background: two flat bold colours, ${c.main} and ${c.accent}, divided by one big smooth S-shaped wave with a thin soft shadow, so it feels like cut paper. A very light grain.
- Left and centre top: the hero, waist up, big, cut out sharply, standing behind the lower wave, breaking over the upper one.
- Upper right on ${c.main}: a small red apple-like or rounded badge with the who-it-is-for text in yellow. Under it the headline, one word per line, giant heavy white Sinhala letters with a soft dark shadow, the whole block turned a few degrees so it feels alive. The last word has one brush underline.
- If the texts give no month or date: leave the date block out, and let the hero be so big that it fills the whole left side, from the order lines up past the headline.
- Lower half on ${c.accent}: left, a ${c.main} square block with the month small on top and the date number gigantic in white; under it the weekday and time in heavy ${c.main} letters, tight.
- Lower right: the subject in heavy red Sinhala letters with a thin shadow, the name in big ${c.dark} letters under it, the title in small dark text, then the phone number.
- Below them a ${c.main} label with the place or logo in white.`,
  },
  future: {
    en: "Big opportunity", website: true,
    hero: "ONLY 1 to 3 people of the group it is for, each doing something exciting that shows the subject, with real detailed objects. Stacked from the upper left to the lower left, looking happy and curious.",
    colours: "main = a rich blue, teal or violet; dark = its deepest shade; accent = fresh yellow.",
    roles: { intro: "5-7 Sinhala words, the dream, in light letters", headline: "4-5 Sinhala words, what the reader gets, in heavy letters", title_en: "the English name of the course or service, 3-6 words", area_label: "2-3 English words for the small label", areas: "3-6 real subjects or services in English, 1-2 words each", box: "who it is for, 3-4 English words, such as FOR GRADE 6-11 STUDENTS", facts: "2-4 facts written as 'Duration : Six months'", join: "3-4 Sinhala words that invite" },
    art: (c) => `LAYOUT (premium campaign ad)
- Background: a smooth ${c.main} gradient with fine vertical light folds like a curtain, turning warm orange-brown near the bottom.
- Top right: a white tab with rounded bottom corners hangs from the edge and holds the logo.
- Left half: the hero people, layered, big, sharp cut-outs with soft shadows, from the top to the bottom card. One detailed object stands in front at the bottom left on a white block.
- Right half, right-aligned: the intro in two lines of thin elegant white Sinhala; the headline in two lines of heavy white Sinhala, bigger; a gap; the English title in clean capitals, first line white, the next lines in ${c.accent}.
- Across the middle, behind the front person: one wide rounded ${c.dark} glass card. In it, left: a small dark pill with the label, then the subjects in small capitals separated by thin lines. Its right end is a deeper blue rounded box with who it is for, the key words in ${c.accent} and bigger.
- Under the card, right-aligned: the facts, the name of each fact light, the value heavy.
- Bottom: one white card with rounded top corners. In it: the invitation line centred, then the phone number big and heavy in ${c.dark} with an icon, a thin divider, and the website or e-mail if given.`,
  },
  home: {
    en: "Family brand", brush: true,
    hero: "The product pack or product, big and front, sharp. Behind it a real Sri Lankan family moment that fits the product, warm window light, people looking at each other or at the product, not at us. In front, the product in use, such as cooked food in a clay bowl.",
    colours: "main = a deep natural colour that fits the brand, such as dark green, navy or maroon; dark = its darkest shade; accent = metallic gold-yellow.",
    roles: { headline: "6-8 Sinhala words in 3 lines, family feeling, why home trusts it, true", script: "the product name in Sinhala, 1-3 words", points: "2 true points, 2-4 Sinhala words each", ask: "3-4 Sinhala words, tells people to ask for it by name", slogan: "3-5 words, a short brand slogan" },
    art: (c) => `LAYOUT (big trusted brand, television-ad feeling)
- Right two thirds: a warm, bright home scene, softly blurred at the back, golden window light. The left third melts smoothly into deep ${c.main}.
- Top left on ${c.main}: the logo, big and proud.
- Under it, left-aligned: the headline in three lines of clean, heavy Sinhala, lines one and three white, line two ${c.accent}. Under it the product name in golden brush letters with one long brush underline.
- Hero: the product stands in the centre front on a wooden table, very big, label perfectly sharp and facing us, with a real shadow. People are behind it on the right. The product in use stands at the lower left in front.
- A few raw ingredients or natural details lie on the table and at the lower right corner, some blurred near the camera.
- Bottom: a thin dark ${c.dark} bar with rounded ends holds the two points, each with a small golden line icon and a divider; at its right end a ${c.accent} gradient label with the ask line.
- Very bottom: a slim ${c.dark} strip with the slogan at the left in ${c.accent} and the phone number at the right in white.`,
  },
  frame: {
    en: "Photo frame", website: true,
    hero: "A real close-up photo that shows the service or product in use: hands, tools, the product. One clear small story. The left upper part stays calm and bright for words.",
    colours: "main = a fresh brand colour such as cyan-blue, green or orange; dark = its deep shade; accent = a lighter tint of it.",
    roles: { intro: "4-6 Sinhala words, speaks to the reader and their plan or worry", headline: "1-2 Sinhala words, the biggest", bar: "3-5 words, continues the headline; may start with an English word", end: "2-3 words that finish the sentence; may start with an English word", small: "one short true condition, or ''" },
    art: (c) => `LAYOUT (clean, trustworthy service ad)
- The whole picture is white. On it lies one big photo with very round corners and an equal white margin at the top and sides. It ends at about 85% of the height. In its lower right corner the white area rises in a smooth curved notch for the logo.
- The photo is real and close, with a cool, clean colour grade. A ${c.main} glow with a fine dot pattern rises from the lower corners of the photo.
- Upper left on the calm part of the photo, left-aligned and set as one tight block: the intro in small heavy letters; the headline gigantic, slanted forward like a sports logo, wide heavy Sinhala letters in a ${c.dark} to ${c.main} gradient; directly under it a solid ${c.dark} bar as wide as the headline with the bar text in white; under that the end line, big, in ${c.dark}. All edges line up.
- The small condition, if given, is tiny and white at the bottom of the photo.
- White footer under the photo: left, the phone number and website in heavy black and ${c.main} letters with small solid icons; right, the logo in the notch.`,
  },
};

const LISTS = new Set(["points", "card1", "card2", "areas", "facts"]);
const COPY_RULES = `HOW GOOD SRI LANKAN ADS SOUND
- Spoken Sinhala, the way people really talk: a question to the reader ("...කමුද?"), a friendly promise, a small rhyme or a play on words. Warm and confident. Use ඔයා, never ඔබ.
- Mix in the English words people really use (Weekend, Budget, Special, Order, Delivery, Online). Keep those in English letters when they are the strong word.
- Short. Every line must fit its place. Never a translated sentence, never stiff company or news language, never empty praise such as උසස් තත්ත්වයේ, විශේෂ, නවතම, අත්විඳින්න.
- Perfect spelling: check න/ණ, ල/ළ, every vowel sign and al-lakuna twice.
- Say what the fact means for the reader, in normal talk. Never translate a fact word by word from English.
- Only true facts from below. Never invent a price, discount, gift, time, place, result, number, review or guarantee. If a fact for a place is missing, return "" for it.
- People order by calling the phone number. Never write WhatsApp, Messenger, inbox, comments, a website or a visit to the shop as a way to order, unless the facts above say so. This is also for the caption.
- No promise to cure or treat anything. No guaranteed exam results.`;
const PLACES = { band: "tape text", script: "BRUSH LINE", side_en: "vertical English line", card1: "first price card", card2: "second price card", badge: "in the badge", day_top: "in the date block, small, top", day_big: "in the date block, gigantic", day_more: "under the date block", subject: "subject, heavy", area_label: "small label", areas: "subject in the card", box: "in the box, who it is for", facts: "fact line", join: "invitation line", ask: "ask line in the golden label", slogan: "slogan", bar: "inside the solid bar", end: "end line under the bar", small: "tiny condition", tag: "tag", kicker: "kicker, right after the tag", headline: "HEADLINE, by far the biggest", closing: "closing line, small", small_en: "small English word tucked on top of the headline", under_en: "small English line tucked under the headline", pill: "inside the pill", line: "line with the arrow icon", time: "day and time", tagline: "tagline, small", name: "name, big", title: "title, small", title_en: "English title", intro: "intro inside the panel", points: "list point", date: "date line inside the panel", chip: "inside the red chip" };
const PHOTO = {
  product: "Image 1 is the real product. Use this exact item: same shape, colours, parts, buttons, label and every word printed on it. Never redraw, clean up or rename it. If a side of it is not in the photo, do not show that side and do not make up words for it. If it already comes with fresh things inside it, they may stay.",
  person: "Image 1 is the real person. Keep the face, hair, skin, age, body, clothes and pose exactly as they are. Only the light, the clean cut-out and the background change. Nobody else is shown.",
  food: "Image 1 is the real food. Show this same dish with the same ingredients, colours and shape. Only the light, the plate, the angle and the background may become better.",
  place: "Image 1 is a real photo of their own work, shop or place. Keep what it shows true. Only the light, the crop and the clean-up of the background change.",
};
const text = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const pairs = (list) => (Array.isArray(list) ? list : []).map(([k, v]) => `- ${text(k)}: ${text(v)}`).join("\n");

/** p = the form as "Read the form" gives it. past = what this shop's last posts said. */
export function recipe(p, past = []) {
  const d = Object.values(DESIGNS).find((x) => x.en === p.style), m = p.more || {};
  if (!d || !p.sinhala) return { on: false };
  const colours = (m.colours || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  const old = past.map((x) => text(x.headline)).filter(Boolean).slice(-8);
  const ask = `You are the best Sinhala advertising copywriter in Colombo. Write the words for one social media poster, and describe its hero photo. A designer has already fixed the layout, so every text must fit its place.

THE BUSINESS
${p.business}${m.kind ? `. Kind of business: ${text(m.kind)}` : ""}${m.about ? `. ${text(m.about)}` : ""}
${m.goal ? `What the owner wants from posts: ${text(m.goal)}\n` : ""}${p.buyers || m.buyers ? `Who buys: ${text(p.buyers || m.buyers)}\n` : ""}${pairs(m.details)}

THIS POST
It is about: ${p.productName}. Image 1 is its real photo.
True facts: ${p.facts || "none given"}
${pairs(m.post)}
${p.mood ? `Feeling: ${p.mood}\n` : ""}${p.rules ? `THE OWNER'S OWN WISHES. Follow them, but never print them as they are:\n${p.rules}\n` : ""}${p.headline ? `The owner wrote the headline. Use it exactly, letter by letter: "${p.headline}"\n` : ""}${old.length ? `Headlines used before. Do something new: ${old.map((x) => `"${x}"`).join(", ")}\n` : ""}
THE PLACES FOR WORDS ON THIS DESIGN
${Object.entries(d.roles).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
The ${d.ownPrices ? "" : "price, "}phone number, delivery line, business name and logo are printed by us. Do not put them into your texts.

THE HERO PHOTO FOR THIS DESIGN: ${d.hero}
First look at image 1. The hero must be what image 1 really shows. If it shows a product and the design wants a person, the product itself is the hero, or a person uses it. If it shows a person, that same person is the hero and nobody else is added. Describe only things that fit the photo.
THE COLOURS FOR THIS DESIGN: ${d.colours}${colours.length ? `\nThe brand's own colours are ${colours.join(" and ")}. Build main${colours[1] ? " and accent" : ""} from them.` : ""}

${COPY_RULES}
- Days, dates and times are written the Sinhala way, such as "ඉරිදා ප.ව. 1.00 - 4.00" or "ජනවාරි 20 රාත්‍රී 8.30ට".
- The lines that sit next to each other must read as one natural sentence.

First write 5 different headlines with their other words, read each one aloud in your head like a Sri Lankan friend would say it, and choose the one that sounds most natural and makes people stop.

Then write the caption for under the post: 2 to 4 short Sinhala lines. The first line makes people stop. Then what it is, the price if there is one, and how to order with the phone number ${p.phone || "(none given)"}. The same rules. 2 emojis at most. Then 3 to 5 hashtags.

Reply with JSON only:
{"other_headlines":["","","",""],"photo":"product, person, food or place","texts":{${Object.keys(d.roles).map((k) => (LISTS.has(k) ? `"${k}":["",""]` : `"${k}":""`)).join(",")}},"hero":"1 or 2 sentences in English for the hero photo","colours":{"main":"#","dark":"#","accent":"#"},"caption":"","hashtags":[""]}`;

  const shape = { "9:16": "\nThe picture is a tall 9:16 phone story. The same layout, stretched to fill the whole height. The hero is much bigger than on a normal post and fills at least half of the height. The headline is as wide as its side allows. Background shapes, hero and decoration run to all four edges. Only the words stay out of the top 9% and the bottom 11%. No large empty area anywhere, above all not at the top: the logo or business name and the headline start high up.", "1:1": "\nThe picture is a square. Keep the same layout, tighter: a slightly smaller hero, and leave out decoration before you make any words small." }[p.ratio] || "";
  const art = `Design one finished social media ad, ready to post. It must be at the level of the best Sri Lankan advertising designers: rich, detailed, organised and expensive-looking.${shape}

${d.art({ main: "«main»", dark: "«dark»", accent: "«accent»" })}

HERO PHOTO
«hero»

THE PHOTOS GIVEN
«photo»${p.logo ? "\nImage 2 is the logo. Place it unchanged in the logo place, once. Give it a plain white or dark area so it is easy to see." : ""}

${LETTERS(d.brush)}

${CRAFT}

THE TEXTS. Copy each one letter by letter from inside the quotation marks:
«texts»`;
  const fixed = [
    !p.logo && p.business && [p.business, "business name in the logo place, plain letters, printed only there"],
    p.price && !d.ownPrices && [p.price, "on the price tag"],
    p.phone && [text(m.order_label) || "ORDER NOW", "order label, small, above the phone number"],
    p.phone && [p.phone, "phone number"],
    m.delivery_line && [text(m.delivery_line), "delivery line, small"],
    d.website && m.website && [text(m.website), "website, small"],
    m.address_line && [text(m.address_line), "address, small, next to a plain location pin icon"],
  ].filter(Boolean);
  return {
    on: true, name: d.en, ask, art, fixed, places: PLACES, photos: PHOTO, order: Object.keys(d.roles),
    rule: "This is a detailed, organised information ad. Panels, rounded shapes, small icons, price tags and a neat order strip are wanted here and are not a fault. Judge the order for the eye, the lettering, the hero photo and the finish.",
  };
}
