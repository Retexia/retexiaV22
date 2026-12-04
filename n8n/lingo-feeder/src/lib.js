// ---- Lingo Feeder shared helpers (copied into each Code node that says "@include lib.js") ----
const cut = (s, n) => { s = String(s == null ? '' : s); return Array.from(s).length > n ? Array.from(s).slice(0, n).join('') + '…' : s; };
const clip = (s, n) => Array.from(String(s == null ? '' : s)).slice(0, n).join('');
const has = v => v !== undefined && v !== null && String(v).trim() !== '';
const money = n => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

/** Lower case, no emojis / punctuation, single spaces: what the quick rules match against. */
const normalize = s => String(s || '').normalize('NFC').toLowerCase()
  .replace(/\p{Extended_Pictographic}/gu, ' ').replace(/[\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{20E3}‍]/gu, '')
  .replace(/[\p{P}\p{S}]/gu, ' ').replace(/\s+/g, ' ').trim();

/** A Sri Lankan mobile number → 0XXXXXXXXX (else ''). */
const localPhone = v => {
  const d = String(v || '').replace(/\D/g, '');
  if (/^94\d{9}$/.test(d)) return '0' + d.slice(2);
  if (/^0\d{9}$/.test(d)) return d;
  if (/^[1-9]\d{8}$/.test(d)) return '0' + d;
  return '';
};

/** A WhatsApp profile name that looks like a first name ("Nimal", "නිමල්"), else ''. */
const NOT_NAMES = new Set(['shop', 'store', 'stores', 'official', 'online', 'mobile', 'phone', 'user', 'whatsapp', 'business', 'enterprises', 'lk', 'the', 'mr', 'mrs', 'miss', 'dr', 'hi', 'hello']);
const firstName = n => {
  const w = String(n || '').replace(/[^A-Za-z඀-෿ ]+/g, ' ').trim().split(/\s+/)[0] || '';
  if (/^[A-Za-z]{2,20}$/.test(w) && !NOT_NAMES.has(w.toLowerCase())) return w[0].toUpperCase() + w.slice(1).toLowerCase();
  if (/^[඀-෿]{2,20}$/.test(w)) return w;
  return '';
};

/** Which style the customer writes in: si (Sinhala script) · sg (Singlish) · en, else keep prev. */
const SINGLISH = /\b(kiyada|kiyd|kiyda|keyada|puluwan\w*|pluwan\w*|ona|oni|one|onee|mata|matath|eka|ekak|akak|dekak|dr|ganna|gnna|danna|denna|karanna|thiyenawa\w*|thiyanawa\w*|nadda|neda|nedda|nathi|na|naa|ow|owu|hari|mokak\w*|kohom\w*|koheda|kawad\w*|wenawa\w*|gena|ewanna|awanna|evanna|bonna|beheth|gedara\w*|salli|ganan|gana|mila|dawas|kiyak|yanawa\w*|enawa\w*|ammala|lamai\w*|ayata|walata|nam|thama|tama|aiyo|ayyo|aney|ane|ela|harida|denne|ganne|wage|witharada|witharai|puluwanda|onada)\b/;
const ENGLISH = /\b(how|what|when|where|which|is|are|can|could|do|does|please|want|need|send|my|the|your|price|much|deliver|order|thank|thanks|hello|available)\b/;
const guessLang = (text, prev) => {
  const s = String(text || '');
  const si = (s.match(/[඀-෿]/g) || []).length;
  const lat = (s.match(/[A-Za-z]/g) || []).length;
  if (si >= 2 && si >= lat * 0.5) return 'si';
  if (lat < 3) return prev;
  const w = s.toLowerCase();
  if (SINGLISH.test(w)) return 'sg';
  if (ENGLISH.test(w) && w.split(/\s+/).length >= 2) return 'en';
  return prev;
};

/** Good morning / afternoon / evening / night key, Sri Lanka time. */
const greetKey = (d = new Date()) => {
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Colombo', hour: 'numeric', hour12: false }).format(d)) % 24;
  return h >= 4 && h < 12 ? 'greet_morning' : h >= 12 && h < 16 ? 'greet_afternoon' : h >= 16 && h < 20 ? 'greet_evening' : 'greet_night';
};

/** One text in the customer's style (Singlish → Sinhala text if no Singlish one), placeholders filled.
 *  With variants (settings.variants) a different wording is picked from turn to turn (seed). */
const hashOf = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const makeText = (texts, lang, variants = {}, seed = '') => (key, vals = {}) => {
  const t = texts[key] || {};
  const main = String(t[lang] || (lang === 'sg' ? t.si : '') || t.si || t.en || '');
  const v = (variants || {})[key] || {};
  const more = Array.isArray(v[lang]) ? v[lang] : [];
  const pool = [main, ...more.filter(x => x && x !== main)].filter(Boolean);
  const raw = pool.length > 1 && seed ? pool[hashOf(seed + '|' + key) % pool.length] : main;
  return raw.replace(/\{(\w+)\}/g, (x, k) => (k in vals ? String(vals[k] == null ? '' : vals[k]) : x))
    .replace(/[ \t]{2,}/g, ' ').replace(/ +([!?.,😊🙏👇])/g, ' $1').replace(/^ +| +$/gm, '').replace(/ ([!?.,])/g, '$1')
    .replace(/\n{3,}/g, '\n\n').trim();
};

/** A long chat reply → 2-3 short WhatsApp messages, split at sentence ends (like people text). */
const splitReply = r => {
  const t = String(r || '').trim();
  if (Array.from(t).length < 110) return [t];
  const parts = t.split(/(?<=[.!?。])\s+|\n+/).map(x => x.trim()).filter(Boolean);
  const out = [];
  for (const x of parts) {
    if (out.length && (Array.from(out[out.length - 1]).length < 35 || out.length >= 3 || /^\p{Extended_Pictographic}+$/u.test(x))) out[out.length - 1] += ' ' + x;
    else out.push(x);
  }
  return out.length ? out : [t];
};

/** The Click-to-WhatsApp pre-filled text ("Hello! Can I get more info on this?") and other openers. */
const PREFILL = /(can i get more info|more info(rmation)? (on|about) this|i('m| am) interested in this|tell me more about this|send me more info|වැඩි විස්තර ලබා ගත හැකිද|මට මේ ගැන (වැඩි )?විස්තර|මේ ගැන තව විස්තර)/i;
const OPENER = /^(hi+|hello+|hey+|helo+|hai+|ayubowan|ආයුබෝවන්|හායි|හලෝ|good (morning|evening|night|afternoon)|gm|ge|details|details please|more details|more info|info|wisthara|wistara|wisthara denna|විස්තර|විස්තර දෙන්න|විස්තර ඕන|price list)( dr| sir| miss| please| plz)?$|^.{0,60}(ගෙන්න ගන්න|ගෙන්නගන්න|ගෙන්වා ගන්න|genna ganna|gennaganna|genna ganne) ?(පුලුවන්ද|පුළුවන්ද|පුලුවන් ද|පුළුවන් ද|puluwanda|puluwan da|pluwanda)$/;

/* ---- Health claims (Meta's Commerce Policy and Sri Lankan advertising rules) ----
 * A claim = a sentence that names an illness / body measure AND says the product changes it
 * ("සීනි පාලනය කරනවා", "reduces cholesterol", "fat burn karanawa"), or an absolute promise
 * ("no side effects", "guaranteed", "permanent", "5 kg"). Product names ("Fat Burn Tablet") and
 * safety advice ("people under treatment for diabetes, ask your doctor") are not claims.
 * claimOf(text, names) → what was found, or ''. Every reply Lingo writes and every product card is checked. */
// Sinhala words are matched only at the start of a word (so "සුව" never matches inside "පහසුවෙන්").
const SI = '(?<![\\u0D80-\\u0DFF\\u200C\\u200D])';
const CLAIM_COND = new RegExp('\\b(diabet\\w*|sugar|glucose|cholesterol|colesterol|kolestarol|pressure|presha|hypertension|bp|fatty liver|liver|gastri\\w*|ulcers?|piles|ha?emorrhoids?|arthritis|joint pain|gout|obes\\w*|weight|fat|belly|tummy|kidney|heart|cancer|tumou?r|asthma|thyroid|varicose|veins?|migraine|headache|insomnia|infertil\\w*|impoten\\w*|erectile|sperm|eczema|psoriasis|infections?|inflammation|swelling|constipation|cough|sinus|symptoms?|disease|illness|pain|seeni|diyawadiya\\w*|wathaya|arshas|leda|rogaya|thalabaru\\w*|bada|badaya)\\b'
  + '|' + SI + '(දියවැඩියා|සීනි|ග්ලූකෝස්|කොලෙස්ට|පීඩන|ප්‍රෙෂර්|ප්රෙෂර්|අක්මා|ලිවර්|ගැස්ට්|අජීර්ණ|බඩ දැවිල්ල|දැවිල්ල|අර්ශස්|පයිල්ස්|ආතරයිටිස්|සන්ධි|වාතය|වාත රෝග|තරබාරු|ස්ථූල|ශරීර බර|අධික බර|බර අඩු|බර පාලන|මේද|උදර|තෙල් තැන්පත්|වකුගඩු|හෘද|හදවත|පිළිකා|ඇදුම|තයිරොයිඩ්|නහර|වෙරිකෝස්|ඉරුවාරද|හිසරද|ලිංගික|ශුක්‍ර|රෝග|ලෙඩ|වේදනා|කැක්කුම|රුදාව|ආසාදන|ඉදිමුම|මලබද්ධ|කැස්ස|පීනස|සෙම(?!ි)|කැසීම|රෝග ලක්ෂණ)', 'iu');
const CLAIM_STRONG = new RegExp('\\b(cur(e|es|ed|ing)|heal\\w*|treat(s|ed|ing|ment)?|remed(y|ies)|control\\w*|reduc\\w*|lower(s|ed|ing)?|decreas\\w*|burn(s|ed|ing)?|melt\\w*|eliminat\\w*|remov\\w*|prevent\\w*|revers\\w*|reliev\\w*|dissolv\\w*|regulat\\w*|normali[sz]\\w*|manag(e|es|ed|ing|ement)|lose|loss|slim\\w*|fix\\w*|adu (karanawa|wenawa|karai|wei|karana|wena|kara)|palanaya\\w*|sanikala\\w*|suwa\\w*|nathi (karanawa|wenawa|karai|wei)|ain (karanawa|wenawa)|pahala (yanawa|danawa)|bahinawa|dahanaya\\w*)\\b'
  + '|' + SI + '(සුව(?!පහසු|ඳ)|පාලන|අඩු කර|අඩු වෙ|අඩුවෙ|අඩු කිරීම|අඩු කරන|නැති කර|නැති වෙ|ඉවත් කර|දහනය|දියකර|සමනය|වළක්ව|නිවාරණ|ප්‍රතිකාර|ප්රතිකාර|බස්ස|යථා තත්ත්ව|සාමාන්‍ය මට්ටම|පලවා)', 'iu');
const CLAIM_SOFT = new RegExp('\\b(help(s|ed|ing)?|support(s|ed|ing)?|improv\\w*|boost\\w*|good for|works? for|wada karanawa|hondai|hodai|hoda (wenawa|karanawa)|udaw\\w*|udau\\w*)\\b'
  + '|' + SI + '(සහාය|උපකාරී|උදව්|උදවු|හොඳයි|හොඳ වෙ|හොඳ කර|වැඩ කරනවා|සමබර)', 'iu');
const CLAIM_ABS = new RegExp('\\b(guarante\\w*|no side ?effects?|zero side ?effects?|without (any )?side ?effects?|side ?effects? (na|naa|nathi|naha|nehe)|athuru ?abadha?(yak|yakwath)? (na|naa|nathi|naha)|100 ?% (result|results|cure|wada|safe|effective)|permanent(ly)?|forever|sadahatama|nittawata|doctor (approved|recommended)|before (and|&) after|clinically proven|fda)\\b|\\d+\\s*(kg|kilo|කිලෝ)|(kg|kilo|කිලෝ)\\s*\\d+'
  + '|' + SI + '(අතුරු ආබාධ(යක්)? (නෑ|නැත|නැහැ|නොමැත|රහිත)|සදහටම|නිට්ටාවට|ස්ථිරවම|සහතික කරනවා|වෛද්‍ය(වරුන්)? (අනුමත|නිර්දේශ)|සම්පූර්ණයෙන්ම (සුව|ආරක්ෂිත))|100%\\s*(ප්‍රතිඵල|සුව|ආරක්ෂිත)', 'iu');
// Safety advice, never a claim: "under treatment for…", "instead of your doctor's medicine", "if you take sugar medicine".
const CLAIM_SAFE = /ප්‍රතිකාර (ලබන|ගන්නා|ගන්න|වෙනුවට|ගනිමින්)|ප්රතිකාර (ලබන|ගන්නා|ගන්න|වෙනුවට)|(medicine|insulin|බෙහෙත්?|ඖෂධ)[^.!?\n]{0,30}වෙනුවට|under treatment|(beheth|medicine|බෙහෙත්) (bonawa|bonna|බොනවා|බොන)( nam| නම්)?|treatment (you|they) (take|get)/giu;
const DOCTOR = /doctor|dr\.? ?\w+ (gen|ge)|වෛද්‍ය|ඩොක්ටර්|දොස්තර/iu;
/** A product name and the shorter ways people write it ("Ayora Fat Burn Tablet" → "fat burn tablet", "ayora fat burn"). */
const nameForms = n => {
  const w = String(n || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s&+-]/gu, ' ').split(/\s+/).filter(Boolean);
  const out = new Set([w.join(' ')]);
  // only forms with the brand (first word) or the kind (last word): "fat burn" alone is a claim, not a name
  for (let i = 0; i < w.length; i++) for (let j = i + 2; j <= w.length; j++) if (i === 0 || j === w.length) out.add(w.slice(i, j).join(' '));
  return [...out].filter(x => x.length >= 6).sort((a, b) => b.length - a.length);
};
function claimOf(text, names = []) {
  let t = ' ' + String(text || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ') + ' ';
  for (const f of names.flatMap(nameForms)) t = t.split(f).join(' ');
  t = t.replace(CLAIM_SAFE, ' ');
  for (const s of t.split(/(?<=[.!?])\s+|\n+|•/u)) {
    const a = CLAIM_ABS.exec(s);
    if (a) return a[0].trim();
    const c = CLAIM_COND.exec(s);
    if (!c) continue;
    const e = CLAIM_STRONG.exec(s) || (DOCTOR.test(s) ? null : CLAIM_SOFT.exec(s));
    if (e) return `${e[0].trim()} + ${c[0].trim()}`;
  }
  return '';
}
/** A product's description card without health claims: lines that make a claim are left out, and a
 *  "✅ *…:*" heading whose points were all claims goes too. Ingredients, use, size, price and the
 *  precautions stay. */
function safeCard(desc, names = []) {
  const lines = String(desc || '').split('\n');
  const out = [];
  let head = -1, kept = 0, helpHead = false;
  const closeHead = () => { if (head >= 0 && !kept) out.splice(head, 1); head = -1; kept = 0; helpHead = false; };
  for (const line of lines) {
    const t = line.trim();
    if (/^✅\s*\*[^*]+\*\s*$/u.test(t)) { closeHead(); head = out.length; helpHead = CLAIM_SOFT.test(t) || /භාවිතා (කළ හැක්කේ|කරන්නේ)/u.test(t); out.push(line); continue; }
    if (head >= 0 && !/^[•\-–]/.test(t)) closeHead();
    if (t && (claimOf(t, names) || (head >= 0 && helpHead && claimOf(out[head] + ' ' + t.replace(/^[•\-–]\s*/u, ''), names)))) continue;
    if (head >= 0 && t) kept++;
    out.push(line);
  }
  closeHead();
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
