// How Lami designs a post. Two ways:
//  1. DESIGNS, nine detailed recipes. A picked one is used for its first post, so the owner gets what the card showed.
//  2. LOOKS, the art director. Every other post: Lami gets four very different looks that this shop has not had lately,
//     picks one, and invents the idea, the scene and the layout for exactly this product. He sees what the last posts
//     looked like and must not come near them. (On 1 January 2027 three posts in a row had the same café, panel and leaves.)
// Learned from the posts the owner showed on 1 January 2027: the level of craft only. No brand, words, photos, people or layouts from them.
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

const any = (list) => list[Math.floor(Math.random() * list.length)];

export const DESIGNS = {
  feast: {
    en: "Food night",
    hero: "ONLY the food itself in a wide plate or bowl, photographed from a low front angle, piled high, fresh and glossy, every ingredient visible. No table, cutlery, people or room.",
    colours: "main = a deep appetising red, maroon or dark green that suits the dish; dark = almost black version of it; accent = warm golden yellow.",
    roles: { tag: "1 English word people use, such as Weekend, Special, New, Hot", kicker: "2-3 Sinhala words that continue the tag", script: "2-3 Sinhala words, warm, for the brush script", headline: "the dish name, 2-3 words, Sinhala first; an English word may stay in English", closing: "4-6 Sinhala words that say who makes it" }, brush: true,
    art: (c) => `LAYOUT (portrait ad for a restaurant)
- Background: ${any(["a dim, warm restaurant at night, strongly blurred, amber lights", "glowing charcoal and thin smoke in the dark, strongly blurred", "a rough, deep-coloured plaster wall with one warm light from the side", "a dark home kitchen in the evening, clay pots far behind, strongly blurred", "a night food street with small coloured bulbs far away, strongly blurred"])}. It fades to near black at the bottom.
- ${any([`A tall ${c.main} colour panel (soft gradient to ${c.dark}) stands`, `A big ${c.main} circle (soft gradient to ${c.dark}) glows`, `A wide ${c.main} arch (soft gradient to ${c.dark}) stands`])} behind the middle, from about 20% to 65% of the height, narrower than the picture.
- Logo tab: a small black tab with rounded bottom corners hangs from the top edge in the centre.
- Under it, centred over the panel: the tag on a tilted-free red pill with accent-yellow italic letters, and right after it the kicker in white. Below, the brush-script line, half white and half ${c.accent}. Below, the giant headline in two lines, white and ${c.accent}, with three small hand-drawn spark strokes at two corners.
- Hero: the food in a wide plate, huge, from edge to edge at 55% to 80% of the height, in front of the panel, steam-fresh, glossy, every ingredient sharp.
- ${any(["Two or three real ingredients of this dish fly near the edges: one very big and blurred in a lower corner, the others small and sharper.", "A light dust of spice, cocoa or flour that belongs to this dish hangs in the air around it, lit from behind.", "Nothing flies around. One real ingredient of this dish lies big and blurred right in front of the camera, in a lower corner."])}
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

/**
 * The art director's looks. Each is a whole different world: place, light, camera and way of designing.
 * group = photo | graphic | craft: two posts in a row never come from the same group. fits = food, thing, person.
 * like = the recipes with the same feeling, so a shop's picks still count. letters = which lettering suits it.
 */
export const LOOKS = {
  morning: { en: "Bright morning", group: "photo", fits: "food thing person", like: ["Photo frame", "Family brand"], letters: ["round", "classic", "clean"],
    look: "Real daylight photo. Pale plaster, linen or light wood in soft cream, sage or sky colours. Low hard sun from one side throws one clear window shadow across everything. Camera at table height, natural lens. The hero is large in the lower right or lower left; the opposite upper part is calm bright wall, and the big headline is printed right on it in one deep colour, as on a magazine page." },
  macro: { en: "So close", group: "photo", fits: "food", like: ["Food night", "Bright burst"], letters: ["block", "round", "slant"],
    look: "Extreme close-up. The most beautiful part of the hero fills the whole picture from edge to edge and runs out of it: gloss, drops, crumbs, layers, threads. Very thin focus, one soft light from behind, so the texture shines. It stays clear what it is. No table, no room, no shapes. The headline sits huge in the soft, out-of-focus part." },
  above: { en: "From above", group: "photo", fits: "food", like: ["Price cards"], letters: ["tall", "clean", "round"],
    look: "Seen straight from above, perfectly flat. One real surface with character: coloured tiles, dark slate, washed wood, a woven mat or bright paper. The hero is big and cut by one edge. The few things that belong to it lie around it in a strict, beautiful order with even gaps, and one hand reaches in. The headline lies on the empty half of the surface as if it was printed there." },
  frozen: { en: "Frozen action", group: "photo", fits: "food thing", like: ["Bright burst", "Food night"], letters: ["slant", "block", "brush"],
    look: "High-speed photo of one violent, beautiful moment: a pour, a splash, a drop, a throw. The hero is slightly tilted in the middle. Everything follows one strong diagonal. Pieces that truly belong to it fly in three sizes: huge and blurred near the camera, sharp in the middle, tiny behind. A plain, saturated background from light to dark, a bright rim light on every edge. The headline is set along the same diagonal." },
  moment: { en: "Real moment", group: "photo", fits: "food thing person", like: ["Family brand", "One big person"], letters: ["brush", "classic", "clean"],
    look: "A still from a good Sri Lankan film: ordinary people caught in the exact second when something small and true happens around the hero. Real home, garden, shop or office, window or evening light, 35mm lens, people not looking at the camera. The hero is sharp and large in front. The upper or lower third is naturally calm, and the headline stands there like a film title." },
  outside: { en: "Out in the open", group: "photo", fits: "food thing person", like: ["Big opportunity", "Photo frame"], letters: ["slant", "clean", "tall"],
    look: "Shot outdoors in a real Sri Lankan place that fits the story: misty tea hills, a beach in gold light, rain behind a veranda, a paddy field at dawn, a village road under big trees. No famous building. Wide lens, very low camera: the hero stands huge in front on a natural surface, the land is far and small behind it. The big sky carries the headline." },
  spotlight: { en: "One light", group: "photo", fits: "food thing person", like: ["Food night", "One big person"], letters: ["classic", "clean", "tall"],
    look: "Almost everything is deep dark colour, not plain black. One narrow light from the back side draws the edge of the hero and a soft glow on a glossy dark surface with a clean reflection. Slow, quiet, very expensive. Few words, lots of dark space. The headline is large but calm, in one warm light colour, no outline and no gradient." },
  oneColour: { en: "One colour world", group: "graphic", fits: "food thing person", like: ["Bright burst", "Colour wave"], letters: ["round", "block", "clean"],
    look: "A studio set where wall, floor and every prop are the same single bold colour in three shades. Only the hero keeps its real colours, so it jumps out. Hard studio light with short, crisp shadows. Two or three big simple objects that belong to the story, painted in that one colour. The headline stands very large on the back wall in a lighter or darker shade of the same colour." },
  giantWord: { en: "Giant word", group: "graphic", fits: "food thing person", like: ["Colour wave", "Bright burst"], letters: ["block", "slant", "tall"],
    look: "The headline is the picture. Its letters run from edge to edge and take the upper 55% of a flat, strong colour with fine print grain. Only two colours plus the hero. The hero is cut out razor sharp and plays with the letters: it leans on them, sits on the last line or looks out between two lines, with a real shadow on them. No letter is hidden. Nothing else around." },
  tiles: { en: "Neat tiles", group: "graphic", fits: "food thing person", like: ["Clear offer", "Price cards"], letters: ["clean", "round", "tall"],
    look: "A modern board of 5 or 6 tiles with round corners, different sizes and perfectly even gaps. One very large tile holds the hero, which breaks out over its edge. One tile shows a real close-up of a detail of it. One holds the headline, one the price, one the details. Every tile has its own flat colour from one fresh family of four colours. Razor-clean, nothing else on the board." },
  popOut: { en: "Out of the frame", group: "graphic", fits: "food thing person", like: ["Photo frame", "Big opportunity"], letters: ["round", "block", "slant"],
    look: "One big bold shape, such as an arch, a circle or a tall window, is cut into a flat bright background. Inside it is a complete real scene with depth and light. The hero bursts out of it towards us, much bigger than the scene, with a real shadow on the flat colour. The headline sits on the flat colour and hugs the shape." },
  split: { en: "Two halves", group: "graphic", fits: "food thing person", like: ["Clear offer", "Colour wave"], letters: ["block", "clean", "tall"],
    look: "The picture is two worlds divided by one razor-sharp straight or diagonal line: morning and night, raw and finished, empty and full, dull grey and full colour, whatever tells this story in one look. The hero stands exactly on the line and belongs to both halves, lit differently on each side. Top and under line sit in one half, the headline crosses both. Never a before-and-after of a body." },
  comic: { en: "Comic pop", group: "graphic", fits: "food thing", like: ["Bright burst"], letters: ["slant", "round", "block"],
    look: "Pop-art print: big halftone dots, thick dark outlines, hard speed lines and flat burst shapes in four loud colours. The hero stays a real photo with a thick white sticker edge and a hard offset shadow. The headline is inside or breaking out of one huge speech shape, slightly turned, with a thick outline. Funny, loud, still tidy." },
  glow: { en: "Soft glow", group: "graphic", fits: "thing person", like: ["Big opportunity", "Clear offer"], letters: ["clean", "slant"],
    look: "Modern technology feeling. A smooth, blurred flow of three fresh colours fills the background, with fine grain. The hero floats, sharp and large, with soft coloured light from the background on its edges. One sheet of frosted glass with round corners stands partly behind it and carries the small details. Everything is airy and exact." },
  weave: { en: "Island pattern", group: "graphic", fits: "food thing person", like: ["Family brand", "Price cards"], letters: ["tall", "painted", "classic"],
    look: "A bold, modern version of Sri Lankan craft: woven mat bands, batik leaves or lacquer rings, drawn big, flat and perfectly regular in three colours. It fills the edges or one half of the picture. The hero sits in a calm single-colour field in the middle with a real shadow. No religious sign. The headline is set in the calm field like the name on a beautiful old tin." },
  paper: { en: "Paper world", group: "craft", fits: "food thing person", like: ["Colour wave"], letters: ["paper", "round"],
    look: "A handmade world of thick cut paper: hills, houses, waves, clouds or plants in five matching colours, in many layers with real soft shadows between them. The camera looks into it like into a small stage. The real hero, a true photo, stands in the middle and the paper world is built around its story. The headline is cut from paper too." },
  print: { en: "Old print", group: "craft", fits: "food thing person", like: ["Price cards", "Family brand"], letters: ["tall", "painted", "classic"],
    look: "An old Ceylon travel or cinema poster: four flat inks, a wide border, big simple shapes of land, sun and trees, slightly misprinted edges, paper grain. The hero is the only full-colour real photo in it, cut out sharply, standing in the printed landscape with a flat printed shadow. The headline arches or stands over it, built into the poster." },
  doodle: { en: "Drawn on top", group: "craft", fits: "food thing person", like: ["Bright burst"], letters: ["marker", "round"],
    look: "A clean real photo of the hero on one plain coloured paper background. On top of it somebody drew by hand with one thick white or black marker and gave it a life: little arms and legs, a crown, a face, a small scene around it, arrows. Loose, witty, few lines, all in one pen. The drawing and the headline tell one joke together. The product itself stays a true, unchanged photo." },
  signboard: { en: "Painted board", group: "craft", fits: "food thing", like: ["Family brand", "Food night"], letters: ["painted"],
    look: "The art of Sri Lankan painted lorries and old boutique boards: shiny enamel paint on real boards with small scratches, pinstripes, simple painted flowers and a painted frame in strong red, yellow, green and blue. Warm side light. The headline is truly painted on the board. The real hero stands in front of it on a narrow wooden shelf, large, with its shadow on the paint." },
  tiny: { en: "Tiny people", group: "craft", fits: "food thing", like: ["Bright burst", "Big opportunity"], letters: ["round", "clean", "slant"],
    look: "The hero is as big as a hill and tiny realistic people, two centimetres tall, work on it or live around it: they climb, paint, measure, carry, have a picnic. Each little group tells a small joke that fits the product. Macro photo with a soft background in one clean colour. The closer you look, the more you find. The headline stands big in the plain sky above." },
};
const LETTERING = {
  block: "extra-heavy modern Sinhala display letters with wide strokes, some corners cut sharp like a stencil; the lines are packed close and lock together like bricks",
  round: "very fat, soft, rounded Sinhala letters, friendly and tight, like rising dough; no sharp corner anywhere",
  tall: "tall, narrow, heavy Sinhala letters in the style of old cinema posters, every line stretched to the same width",
  classic: "elegant Sinhala letters with a strong change from thick to thin, like the title of a beautiful printed book, set very large with plenty of air",
  brush: "the headline painted by hand with one wide wet brush: fast, confident Sinhala strokes with dry ends, easy to read",
  marker: "thick hand-written marker letters in Sinhala, a little uneven, charming and very easy to read",
  slant: "wide, heavy Sinhala letters that lean forward like a sports brand, with flat clean cuts",
  painted: "sign-painter's Sinhala letters: heavy, slightly curved, with a second colour as a solid shade on one side and one thin highlight line",
  paper: "Sinhala letters cut from thick coloured paper, heavy and simple, each with a small real shadow",
  clean: "precise, modern, heavy Sinhala sans letters, calm and perfectly even, one single colour",
};
const STRIP = {
  corners: "Bottom: two small, neat blocks on one line, without boxes. Left: the order label small, the phone number under it. Right: the delivery line.",
  line: "Bottom: one fine straight line from side to side. Under it, on one centred line: the order label small, the phone number bigger, the delivery line small.",
  button: "Bottom: one solid rounded bar, about 60% of the width, holds a plain telephone receiver icon and the phone number, big. The order label is small above it, the delivery line small below it.",
  block: "Bottom: one solid band of colour from edge to edge, about 12% of the height. In it, left: the order label small and the phone number very big. Right: the delivery line in two short lines.",
  column: "The order label, the phone number and the delivery line are one tidy left-aligned column directly under the small texts. The bottom edge belongs to the picture.",
  card: "The order label, the phone number and the delivery line are printed on one real small thing that belongs to the scene, such as a folded card, a paper label or a ticket, near the bottom, straight enough and big enough to read on a phone.",
};
const PRICE = {
  tag: "a real card tag that leans on the hero or hangs from it on a string",
  circle: "one flat solid circle that overlaps the edge of the hero like a sticker",
  plain: "no box at all: the number itself is giant and stands right beside the hero",
  strip: "a slim slanted strip of colour that runs in from the nearest edge and ends at the hero",
  corner: "one solid quarter circle in a free corner, the number big inside it",
  sign: "a small standing sign next to the hero, like on a market table",
};
const NAME = {
  left: "top left, no box behind it", right: "top right, no box behind it", centre: "top centre, no box or tab behind it",
  foot: "small, centred, at the very bottom edge under everything", side: "small, running from bottom to top along the right edge",
};
/** The thought behind a post. Three are offered each time, never the ones of the last posts. */
const WAYS = {
  craving: "The second before the first bite, touch or use. People feel it in their own mouth or hands.",
  true_moment: "A small, true, funny thing that happens in every Sri Lankan home, school, bus or office. The product belongs in it.",
  for_someone: "It is about one person the reader loves and what their face will do. Name who: mother, friend, boss, neighbour.",
  secret: "A cheeky confession everybody knows from themselves, said the way a friend whispers it.",
  question: "The question people really ask, or secretly think, before they buy exactly this.",
  wrong_size: "One thing is impossibly big or small, but looks completely real, and that says something about the product.",
  visual_joke: "The picture alone is a clever joke about what the product does. It works with the words covered.",
  just_before: "The frozen second before something happens. People must look to know what comes next.",
  two_sides: "A playful fight between two choices or two people, so everybody wants to answer.",
  old_way: "The annoying old way against the easy way, exaggerated and funny.",
  maker: "The hands, the hour or the care behind it. Honest and close, never sentimental.",
  price: "The real price as the surprise: what else costs that, or what you get for it. Only true comparisons.",
};
const TONE = {
  vivid: "loud, saturated, happy colour over the whole picture", dark: "deep and dark, with one strong light",
  pale: "light and airy, one clean fresh colour, not beige", rich: "warm, full mid-tones such as rust, mustard, moss or plum", cool: "cool and fresh: blues, greens, mint, silver",
};
/** What earlier posts looked like, for posts made before Lami wrote it down. */
const SEEN = {
  "Food night": ["photo", "a dim café at night with hanging bulbs, a tall dark-red or brown colour panel in the middle, a red tag with one English word, the dish on a white stand in front, green leaves and a dashed line, price on a yellow tag"],
  "Bright burst": ["graphic", "a white sunburst with one wide slanted colour band, the product cut out in the middle, a white card at the bottom"],
  "Colour wave": ["graphic", "two flat colours divided by an S-shaped wave, a turned headline at the upper right"],
  "Price cards": ["graphic", "one flat earthy colour, cream price cards, dishes along the bottom"],
  "One big person": ["photo", "a dark studio, one person at the right, a text column at the left"],
  "Clear offer": ["graphic", "a white background, one big rounded colour panel, a person at the upper right"],
  "Big opportunity": ["graphic", "a blue curtain-like gradient, people at the left, text at the right, a white card at the bottom"],
  "Family brand": ["photo", "a warm home scene melting into a dark colour at the left, the pack in the centre"],
  "Photo frame": ["photo", "one rounded photo on white, slanted headline at the upper left"],
};

const LISTS = new Set(["points", "card1", "card2", "areas", "facts"]);
const COPY_RULES = `HOW GOOD SRI LANKAN ADS SOUND
- Spoken Sinhala, the way people really talk: a question to the reader ("...කමුද?"), a friendly promise, a small rhyme or a play on words. Warm and confident. Use ඔයා, never ඔබ.
- Mix in the English words people really use (Weekend, Budget, Special, Order, Delivery, Online). Keep those in English letters when they are the strong word.
- Something that is in the box is not "free", and a feature is not a promise: say exactly what the fact says.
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

const ANY_LOOK = "Let Lami choose";
const mix = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
/** One of the keys that the last posts did not use. */
const fresh = (keys, used) => { const free = keys.filter((k) => !used.includes(k)); return any(free.length ? free : keys); };
const FITS = { Food: "food", Classes: "person", Beauty: "person", Services: "person", "Travel and study": "person", "Product shop": "thing", Fashion: "thing", "My own brand": "thing" };

/** p = the form as "Read the form" gives it. past = what this shop's last posts said and looked like, newest last. */
export function recipe(p, past = []) {
  const d = Object.values(DESIGNS).find((x) => x.en === p.style), m = p.more || {};
  if ((!d && p.style !== ANY_LOOK) || !p.sinhala) return { on: false };
  // "Change it" with the owner's own words: the same look again, only the wish is new.
  const same = m.again ? [...past].reverse().find((x) => text(x.headline) === text(m.again)) : null;
  if (same?.look?.world && LOOKS[same.look.world]) return director(p, past, same);
  // A picked design is drawn from its own recipe once. After that it is a taste, not a stencil.
  if (!d || (past.some((x) => x.way === d.en) && same?.way !== d.en)) return director(p, past);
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

const WORN_OUT = "hanging light bulbs in a blurred café, flying green leaves, thin dashed lines, little spark strokes around the headline, a red tag with one English word such as Special, a black tab hanging from the top, a tall colour panel behind the hero, sunbursts, golden dust, a round stone stand";

/** The fixed form of the art director's answer, so that no part can be missing or in another place. */
const FORM = (keys, ways) => {
  const t = { type: "string" }, list = (items) => ({ type: "array", items }), box = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
  return box({
    ...(ways ? { ideas: list(box({ way: { type: "string", enum: ways }, headline: t, picture: t, score: { type: "integer" } })), way: { type: "string", enum: ways } } : {}),
    pick: { type: "string", enum: keys }, photo: { type: "string", enum: ["product", "person", "food", "place"] }, texts: box({ top: t, headline: t, under: t, points: list(t) }), art: box({ idea: t, scene: t, layout: t, detail: t }),
    hero: t, colours: box({ main: t, dark: t, accent: t }), caption: t, hashtags: list(t),
  });
};
/** What a 👎 with a reason means for the next picture: [for the writer, for the picture maker]. */
const BETTER = {
  busy: ["Fewer things: the hero and at most 2 other things, and more empty space.", "Keep it calm: the hero and at most 2 other things."],
  fake: ["Everything looks real or really made by hand: true materials, small natural faults, no plastic shine, no perfect computer surfaces.", "Nothing looks like a computer picture: true materials and small natural faults."],
  product: ["The product stands the way image 1 shows it, from the same side, large and not covered.", "The product has exactly the shape, parts, colours and label of the photo, seen from the same side."],
  words: ["Only simple everyday Sinhala words with the spelling everybody knows. No word games that could be read as a mistake.", ""],
};
const LIKED = { look: "the whole style", idea: "the idea", colours: "the colours", letters: "the letters", clear: "easy to read", busy: "too many things in it", fake: "it looked fake", product: "the product looked different", words: "the words" };
/** The art director: a new look, idea and scene for every post. */
function director(p, past, same = null) {
  const m = p.more || {}, last = past.slice(-8), looks = last.map((x) => x.look || {});
  // The owner's 👍 and 👎. They move the choice towards their taste; what the last posts looked like still stays away.
  const taste = m.taste || {}, vote = (what, k) => Number((taste[what] || {})[k]) || 0, likes = [p.style, ...(m.likes || [])].filter((x) => vote("worlds", x) >= 0);
  const fit = (what, list) => { const ok = list.filter((k) => vote(what, k) >= 0), l = ok.length ? ok : list; return [...l, ...l.filter((k) => vote(what, k) > 0)]; };
  const fits = FITS[m.kind], group = (x) => (x ? (LOOKS[x.look?.world] || {}).group || (SEEN[x.way] || [])[0] : "");
  // Four looks: none from the last posts, not the same group as the very last one, one the shop is known to like.
  const every = Object.keys(LOOKS).filter((k) => !fits || LOOKS[k].fits.includes(fits)), good = every.filter((k) => vote("worlds", k) >= 0), all = good.length >= 6 ? good : every;
  const unused = all.filter((k) => !(vote("worlds", k) > 0 ? looks.slice(-5) : looks).some((l) => l.world === k)), other = unused.filter((k) => LOOKS[k].group !== group(past[past.length - 1]));
  const weak = (k) => (taste.weak || []).includes(k) && vote("worlds", k) <= 0;
  const pool = mix(other.length >= 4 ? other : unused.length >= 4 ? unused : all).sort((a, b) => weak(a) - weak(b)), liked = pool.find((k) => LOOKS[k].like.some((x) => likes.includes(x))), loved = pool.find((k) => vote("worlds", k) > 0);
  const keys = same ? [same.look.world] : [...new Set([loved, liked, ...pool].filter(Boolean))].slice(0, 4);
  const used = (what) => looks.slice(-3).map((l) => l[what]).filter(Boolean);
  const set = same ? same.look : { strip: fresh(Object.keys(STRIP), used("strip")), price: fresh(Object.keys(PRICE), used("price")), name: fresh(Object.keys(NAME).filter((k) => !p.logo || k !== "side"), used("name")), tone: fresh(fit("tones", Object.keys(TONE)), used("tone")) };
  const ways = [...new Set(mix(fit("ideas", Object.keys(WAYS).filter((k) => (k !== "price" || p.price) && !looks.slice(-5).some((l) => l.idea === k)))))].slice(0, 3);
  const strip = STRIP[set.strip] || STRIP.line, price = PRICE[set.price] || PRICE.plain, name = NAME[set.name] || NAME.left;
  const colours = (m.colours || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)), lead = colours.length && !looks.slice(-2).some((l) => l.brand) && !same;
  const seen = last.map((x) => `- ${x.look?.scene ? `${(LOOKS[x.look.world] || {}).en || ""}: ${text(x.look.scene)}${x.look.colours ? ` Colours ${[].concat(x.look.colours).join(", ")}.` : ""}` : (SEEN[x.way] || [])[1] || text(x.shot).slice(0, 160)}${x.headline ? ` Headline: "${text(x.headline)}"` : ""}`);
  const better = (taste.better || []).filter((k) => BETTER[k]), said = (x) => `- ${(LOOKS[x.world] || {}).en ? `${LOOKS[x.world].en}: ` : ""}${text(x.scene)}${x.headline ? ` Headline: "${text(x.headline)}".` : ""}${(x.why || []).length ? ` Because of: ${x.why.map((k) => LIKED[k]).filter(Boolean).join(", ")}.` : ""}`;
  const loves = (taste.loved || []).map(said), nots = (taste.not || []).map(said), noColours = (taste.colours || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  const owner = same ? "" : [
    loves.length && `The owner loved these:\n${loves.join("\n")}`, nots.length && `The owner did not like these:\n${nots.join("\n")}`,
    (loves.length || nots.length) && "Learn the taste behind it, such as the mood, the closeness, the amount of things and the kind of joke. Never repeat a place, an idea or a headline from here.",
  ].filter(Boolean).join("\n");
  const wishes = [...better.map((k) => BETTER[k][0]), !same && noColours.length ? `Not as main colour, nor anything close to it: ${noColours.join(", ")}.` : ""].filter(Boolean).map((x) => `- ${x}`).join("\n");

  const ask = `You are the art director and the Sinhala copywriter of the best small advertising agency in Colombo. Other designers save your work to learn from it, and it still sells the same day. Plan one social media post. A picture maker will draw it exactly as you describe, so be precise.

THE BUSINESS
${p.business}${m.kind ? `. Kind of business: ${text(m.kind)}` : ""}${m.about ? `. ${text(m.about)}` : ""}
${m.goal ? `What the owner wants from posts: ${text(m.goal)}\n` : ""}${p.buyers || m.buyers ? `Who buys: ${text(p.buyers || m.buyers)}\n` : ""}${pairs(m.details)}

THIS POST
It is about: ${p.productName}. Image 1 is its real photo.
True facts: ${p.facts || "none given"}
${pairs(m.post)}
${p.mood ? `Feeling: ${p.mood}\n` : ""}${p.rules ? `THE OWNER'S OWN WISHES. They win over everything except the truth. Follow them, but never print them as they are:\n${p.rules}\n` : ""}${p.headline ? `The owner wrote the headline. Use it exactly, letter by letter: "${p.headline}"\n` : ""}
${same ? `THE OWNER LIKES THIS POST AND WANTS ONE CHANGE
It looked like this: ${text(same.look.scene)} ${text(same.look.layout)} Colours ${[].concat(same.look.colours || []).join(", ")}. Headline: "${text(same.headline)}".
Keep the look, the scene, the colours and the headline. Change only what the owner's wishes ask for.

THE LOOK` : `${seen.length ? `THIS SHOP'S LAST POSTS, newest last
${seen.join("\n")}
The new post must look as if a different designer made it on a different day: another place, another light, another camera height, another main colour, other props, another kind of headline. It also gives another reason to buy: if the last headlines talk about one fact, leave that fact for the caption. If someone puts it next to these, nothing may look repeated except the product.

` : ""}${owner ? `THE OWNER'S TASTE, from their own votes\n${owner}\n\n` : ""}FOUR LOOKS. Choose the one that makes the strongest post for exactly this product`}
${keys.map((k) => `- ${k} (${LOOKS[k].en}): ${LOOKS[k].look}`).join("\n")}${wishes ? `\n\nDO BETTER THAN LAST TIME. The owner asked for this\n${wishes}` : ""}

HOW TO WORK
1. Look at image 1 like a photographer. What is the most beautiful or surprising thing about it? What does the buyer dream of, fear or joke about?
2. Find the idea. ${same ? "It stays the same this time." : `Write one for each of these three ways of thinking, in "ideas", and score it 1 to 10 for "would a stranger stop, smile and understand it in two seconds?". Be harsh: a normal ad is 5. Then take the best one and make it simpler and bolder.
${ways.map((k) => `   - ${k}: ${WAYS[k]}`).join("\n")}
   Picture and headline need each other: neither says it alone. This is the level (other products, never use these again):
   - a pillow: the alarm clock has fallen asleep on it. Headline: who will wake the clock?
   - a chilli sauce: a fire extinguisher stands beside the plate like a dinner guest. Headline: shall we start?
   - an umbrella: at the bus stop a wet cat has already taken half of it. Headline: is there room for me too?`} "The product on a table in nice light" is not an idea. Neither are big letters, a nice background or a style of drawing.
3. Build the scene for that idea inside the chosen look. Name real things, materials, the direction and colour of the light, the height and distance of the camera, what is near and what is far. A place is a real Sri Lankan place. 1 hero, at most 5 other things, each with a reason.
4. Place everything: where the hero stands and how big it is, where the headline goes and how wide it runs, where the calm areas are. Big against small: the headline or the hero takes at least half of the picture.
5. Read your plan again. If it could be used for any other product, or if it is the first thing everybody would think of, start again.

TRUTH ABOUT THE PICTURE
- The hero is what image 1 really shows, and it stays exactly the same. If it shows a person, that same person is the hero and nobody else is added.
- Nobody writes, prints or pipes letters in the picture, and no prop has a place for writing: the picture maker would invent words there.
- It works like in real life. Show only the sides that image 1 shows. No other brands, no famous people or buildings, no religious signs, no writing on props.
- Never use these worn-out things: ${WORN_OUT}.
- Steam only on food that is served hot. Only ingredients that are really in the product.

TONE OF THIS POST: ${TONE[set.tone] || TONE.rich}. If the chosen look needs something else, the look wins.
COLOURS: main = the biggest area, dark = its depth and the dark letters, accent = one hot or light opposite colour. They fit the idea and make the product look its best.${colours.length ? (lead ? ` The brand's own colours are ${colours.join(" and ")}. Use one of them as main or accent this time.` : ` The brand's own colours are ${colours.join(" and ")}. This time use them only in one small place, and choose a new main colour.`) : ""}

THE WORDS ON THE PICTURE
- headline: 2 to 5 Sinhala words, by far the biggest. It opens a question, makes a small joke or says the wish out loud. Not the product name with an adjective. Write it in 1 to 3 lines with \\n between them.
- top: 2 to 5 words that lead into the headline, or ""
- under: 2 to 6 words that finish the thought and make clear what is sold, or ""
- points: only true details the buyer needs, such as days and times, grade, packs with prices, sizes or places, 1 to 5 words each, at most 4. Never repeat what the headline, top or under already says. [] for most posts about one product: fewer words sell better. Days, times and pack prices that are given above must be here.
The ${p.price ? "price, " : ""}phone number, delivery line, business name and logo are printed by us. Do not put them into your texts.

${COPY_RULES}
- Days, dates and times are written the Sinhala way, such as "ඉරිදා ප.ව. 1.00 - 4.00".
- top, headline and under read as one natural sentence or a question with its answer.

Write the headline of every idea, read it aloud in your head like a Sri Lankan friend would say it, and throw away what sounds translated, stiff or bent to fit.

Then write the caption for under the post: 2 to 4 short Sinhala lines. The first line makes people stop. Then what it is, the price if there is one, and how to order with the phone number ${p.phone || "(none given)"}. The same rules. 2 emojis at most. Then 3 to 5 hashtags.

Everything inside "art" is in English. Reply with JSON only:
{${same ? "" : `"ideas":[{"way":"${ways.join(" or ")}","headline":"","picture":"1 short sentence","score":0}],"way":"the way of the best idea",`}"pick":"${keys.join(" or ")}","photo":"product, person, food or place","texts":{"top":"","headline":"","under":"","points":[]},"art":{"idea":"1 sentence: what makes people stop","scene":"3 or 4 sentences: place, things, materials, light","layout":"3 or 4 sentences: where hero, headline, small texts and calm areas are, and how big","detail":"1 sentence: one small thing people notice second"},"hero":"1 or 2 sentences: how the hero looks, its angle and light","colours":{"main":"#","dark":"#","accent":"#"},"caption":"","hashtags":[""]}`;

  const shape = { "9:16": "\nThe picture is a tall 9:16 phone story. The scene fills the whole height, the hero is at least half of it. Only the words stay out of the top 9% and the bottom 11%. No large empty area at the top.", "1:1": "\nThe picture is a square. Keep everything a little tighter, and leave out props before you make any words small." }[p.ratio] || "";
  const art = (k) => { const letters = same?.look.letters || fresh(fit("letters", LOOKS[k].letters), used("letters")); return { name: LOOKS[k].en, group: LOOKS[k].group, letters, brand: Boolean(lead), strip: set.strip, price: set.price, name_at: set.name, tone: set.tone, rule: `${LOOKS[k].look} The idea of this post: `, art: `Design one finished social media post. It must look as if the best designer and the best photographer of an agency worked on it for two days: one clear idea, rich real materials, perfect lettering. Never like a template.${shape}

THE LOOK: ${LOOKS[k].en}
${LOOKS[k].look}

THE IDEA
«idea»

THE SCENE
«scene»

THE HERO
«hero»

WHERE THINGS ARE
«layout»
One small detail people notice second: «detail»

COLOURS
Mostly «main», with «dark» for depth and «accent» only for the key word and one or two small things. The product keeps its own colours.

THE PHOTOS GIVEN
«photo»${p.logo ? "\nImage 2 is the logo. Place it unchanged, once, where the business name belongs. Give it a calm plain area so it is easy to see." : ""}

LETTERING, as important as the photo
- Headline: ${LETTERING[letters]}. It looks drawn for this post by hand, not typed. One word is clearly bigger or in another colour.
- The headline is at least five times bigger than the small texts. The small texts use one clean, medium-weight Sinhala sans. An English word uses a strong modern English sans. Two lettering styles in the whole picture, not more.
- Every Sinhala letter is perfect: each vowel sign, al-lakuna, rakaransaya and yansaya exactly as written. There is room for the signs above and below each line. The hero may touch the headline, but no letter and no sign is ever covered or cut.

ORDER DETAILS, small, neat and easy to find
- ${strip}
- Business name or logo: ${name}.${p.price ? `\n- Price: ${price}. The රු. or Rs. part is smaller than the number.` : ""}
- At most one icon in the whole picture: a plain telephone receiver next to the number. If the scene needs the place, move these a little, but keep them straight and together.

CRAFT
- The eye goes: headline or hero first, then the other, then the small texts, then how to order. Everything sits on an invisible grid with equal margins, all text at least 5% from the edges.
- A photo is a real photo: true materials, real light with one direction, real contact shadows, natural depth, natural skin and hands. Clean edges, no halo, no plastic shine.
- Few colours, strong contrast behind every word, and a calm place for the eye. Nothing is there only to fill space.
- The hero appears once. Never a second copy of it or its box.${better.map((b) => (BETTER[b][1] ? `\n- ${BETTER[b][1]}` : "")).join("")}
- None of these: ${WORN_OUT}.
- Print ONLY the texts listed below, once each. The words in brackets only say where a text goes, never print them. No other words, letters, numbers, watermarks, QR codes, rating stars, awards, app logos or letter-like marks anywhere, also not in the background or on props. What is printed on the product itself stays.

THE TEXTS. Copy each one letter by letter from inside the quotation marks:
«texts»` }; };
  const fixed = [
    !p.logo && p.business && [p.business, "business name, plain letters, printed only once"],
    p.price && [p.price, "price"],
    p.phone && [text(m.order_label) || "ORDER NOW", "order label, small"],
    p.phone && [p.phone, "phone number"],
    m.delivery_line && [text(m.delivery_line), "delivery line, small"],
    m.address_line && [text(m.address_line), "address, small, near the phone number"],
  ].filter(Boolean);
  return {
    on: true, name: p.style, ask, form: FORM(keys, same ? null : ways), art: "", looks: Object.fromEntries(keys.map((k) => [k, art(k)])), fixed, photos: PHOTO, order: ["top", "headline", "under", "points"],
    places: { top: "small line that leads into the headline", headline: "HEADLINE, by far the biggest", under: "small line that finishes the headline", points: "detail, small and neat" }, rule: "",
  };
}
