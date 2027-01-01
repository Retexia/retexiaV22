import type { Lang } from "./options";

/** Everything Lami says, in English and in everyday Sinhala. */
const en = {
  nav: { home: "Home", calendar: "Calendar", make: "New post", comments: "Comments", reports: "Reports", settings: "Settings" },
  common: {
    save: "Save", saved: "Saved", next: "Next", back: "Back", skip: "Skip for now", more: "More", less: "Less", change: "Change", close: "Close", tryAgain: "Try again",
    oops: "Something went wrong on my side. Please try again.", offline: "No internet just now. Check your connection and try again.", optional: "optional", waitingMeta: "Waiting for Meta approval", signOut: "Sign out", language: "Language",
  },
  hello: {
    title: "Hi, I'm Lami.", line: "I make the posts and videos for your shop. You just say yes.", button: "Sign in with Retexia", note: "Free for every Retexia account for now.",
    chat1: "I need a post for this juice blender", chat2: "On it! Give me a few minutes.",
  },
  closed: { title: "This account can't open Lami right now.", line: "If you have another Retexia account, sign in with that one. If you think this is a mistake, write to support@retexia.com.", who: "You are signed in as", button: "Go to Retexia", other: "Sign in with another account" },
  setup: {
    step: "Step {n} of {all}",
    shopSay: "Nice to meet you! Tell me about your shop.", shopName: "Shop name", shopNameHint: "It goes on every post", about: "What do you sell?", aboutHint: "Gifts, kitchen things, toys…", phone: "Phone number for orders", language: "Posts in",
    logoSay: "Do you have a logo?", logoPick: "Choose logo", logoChange: "Choose another",
    productSay: "Show me the first thing you sell.", productSub: "One clear photo is enough. I never change your product.",
  },
  product: {
    rs: "Rs {n}",
    add: "Add a product", photo: "Photo", photoPick: "Take or choose a photo", name: "Product name", price: "Price (Rs)", facts: "True facts", factsHint: "Size, colour, what it does, delivery price…", factsNote: "I only write what you tell me here. No made-up claims.",
    save: "Save product", remove: "Hide", removed: "Hidden. Your old posts stay.", empty: "No products yet.", photoFirst: "Please add a photo first.",
  },
  make: {
    say: "What are we posting today?", pick: "Choose a product", wishSay: "Anything special?", wish: "Say what you want, in your own words", wishHint: "Example: show it on a kitchen table, make it funny", wishOptional: "Or leave it empty. I'll think of something.",
    button: "Make my post", sending: "Sending…", leftOne: "{n} posts left this month", size: "Size", style: "Style", mood: "Feeling", language: "Language", headline: "Your own headline", headlineHint: "Leave empty and I'll write it", buyers: "Who buys it?", buyersHint: "Parents, students, shop owners…",
  },
  wait: {
    you: "Make a post for {p}", youRedo: "Try {p} again", youVideo: "Make {p} move",
    waiting: "Got it! Starting now…", thinking: "Thinking of ideas and choosing the best one…", drawing: "Drawing it now. This is the slow part…", checking: "Reading every word again to catch mistakes…",
    videoThinking: "Thinking of a crazy move…", videoDrawing: "Making the video now. This is the slow part…", videoChecking: "Watching it to be sure it's good…",
    s1: "Thinking", s2: "Drawing", s2v: "Making", s3: "Checking", leave: "You can close this page. I keep working, and it will be on your Home page.", usual: "Usually 2 to 5 minutes", usualVideo: "Usually 4 to 12 minutes", time: "{m} min {s} s",
  },
  result: {
    say: "Here it is! What do you think?", saySure: "I read every word again. It's all correct.", notSure: "Please read it carefully before you say yes.", notSureWords: "I couldn't read these words clearly:", failed: "I couldn't make this one.", failedKeep: "That try didn't work, so I kept your old picture.", free: "It didn't use anything from your month.",
    approve: "Approve", approved: "Approved for {d}", approvedSay: "Great, it's in your calendar.", approvedNote: "It's in your playlist. Until Meta approves us, download it and post it on that day.", day: "Change the day", unapprove: "Take back my yes",
    redo: "Redo", simple: "More simple", detailed: "More detailed", move: "Make it move", download: "Download", downloadVideo: "Download video", copy: "Copy caption", copied: "Copied", caption: "Caption", redosLeft: "{n} redos left this month", picture: "Picture", video: "Video", videoNotSure: "I'm not fully happy with this video. Watch it before you use it.", videoFailed: "The video didn't work this time.",
  },
  move: {
    say: "How should it move?", sub: "5 seconds, with sound.", motion: "Move", energy: "Energy", music: "Music", button: "Make it move", left: "{n} videos left this month", notTall: "Videos need a tall picture.", notTallSub: "This post isn't tall (9:16). I can make a tall one of the same product, and then make it move.", makeTall: "Make a tall one", quality: "Test quality: a little soft, good for trying.",
  },
  home: {
    hi: "Hi {name}!", none: "Nothing is waiting for you.", one: "1 post is waiting for your yes.", many: "{n} posts are waiting for your yes.", first: "Shall we make your first post?", firstSub: "Choose a product, say what you want, and I'll do the rest.",
    waiting: "Waiting for your yes", working: "I'm working on", failed: "Didn't work", left: "Left this month", posts: "Posts", redos: "Redos", videos: "Videos", of: "of {n}", next: "Coming up", button: "New post", look: "Look",
  },
  calendar: { say: "Your month", empty: "No approved posts this month yet.", emptySub: "When you approve a post, I put it here.", today: "Today", prev: "Month before", next: "Month after", note: "I can't post by myself yet. That starts after Meta's approval." },
  settings: {
    say: "Tell me how you like it.", shop: "Your shop", logo: "Logo", products: "Products", style: "Your style", rules: "Your own rules", rulesHint: "Example: never use red. Always write our Kandy address.", languages: "Languages", appLanguage: "Lami speaks", postLanguage: "Posts in", save: "Save changes", unsaved: "You have changes that aren't saved", connect: "Facebook and Instagram", connectNote: "Connecting your page opens after Meta approves us.",
  },
  comments: { say: "I'll answer your comments and messages here.", sub: "I can't do it yet. Meta must approve Retexia first.", l1: "Answer in Sinhala, English and Singlish", l2: "Use only your real prices and facts", l3: "Pass hard questions to you", empty: "No messages to show. Your page isn't connected yet." },
  reports: { say: "I'll tell you every week what worked.", sub: "I can't do it yet. Meta must approve Retexia first.", l1: "Which posts people liked", l2: "Which post is worth a boost, and why", l3: "I never spend money without your yes", empty: "No numbers to show. I won't make them up." },
  problem: {
    no_shop: "I can't find your shop. Please sign in again.", bad_order: "Something was missing. Please try again.", no_post: "I can't find that post.", no_product: "Please choose a product first.", not_tall: "Videos need a tall picture (9:16).",
    limit_post: "You've used all your posts for this month. New ones start on the 1st.", limit_redo: "You've used all your redos for this month. New ones start on the 1st.", limit_video: "You've used all your videos for this month. New ones start on the 1st.", too_many_failed: "A lot went wrong today, so I'm taking a break. Please try again tomorrow, or tell the Retexia team.",
    not_started: "I couldn't start. Please try again.", too_slow: "This took too long, so I stopped. Please try again.", not_saved: "I made it, but couldn't save it. Please try again.", busy: "My picture maker is very busy. Please try again in a few minutes.", made: "I couldn't make a good one this time. Please try again.",
    photo: "Please choose a JPG, PNG or WebP photo.", photoBig: "That photo is too big. Please choose a smaller one.", name: "Please write a name.", shopName: "Please write your shop's name.", phone: "Please write a phone number.",
    limit_answers: "I've used all my answers for this month. New ones start on the 1st.", full_today: "Many shops used me today, so I'm full until midnight. Please come back tomorrow.", no_credits: "My credits are finished for now. The Retexia team has to top them up. Please try again later.", no_thinking: "I couldn't think just now. Please try again in a minute.", thinking_busy: "One moment, I'm already on it.",
    week_full: "Your next 7 days are already full.", too_many: "That's the most I can keep. Please remove some first.", empty: "Please write something first.", too_late: "Meta lets a shop answer only within 24 hours. This customer must write first.", no_chat: "I can't find that chat.", no_comment: "That comment is already done.",
    design_sinhala: "This design is only for Sinhala posts for now. Choose Sinhala, or pick a simple look.", not_live: "Sending isn't switched on yet. It starts after Meta's approval.", reconnect: "This page or number isn't connected yet.", past: "That day has already passed.", title: "Please write a short title.", faq: "Please write the question and the answer.", dates: "The last day must be after the first day.", day: "Please choose a day.", time: "Please choose a time.",
  },
  size: { post: "Post", tall: "Story / Reel", square: "Square" },
  mood: { funny: "Funny", warm: "Warm", cool: "Premium", offer: "Big offer" },
  lang: { Sinhala: "Sinhala", English: "English" },
  style: { choose: "New look every time", clean: "Clean and minimal", full: "Full and detailed", dark: "Dark luxury", bright: "Bright and funny", paper: "Paper cut-out", photo: "Real-life photo", bold: "Big bold letters" },
  motion: { surprise: "Surprise me", mix: "Crazy mix", shapes: "Shape storm", splash: "Liquid splash", burst: "Burst and land", zoom: "Super zoom out", drop: "Big drop", cut: "Paper cut", fly: "Fly through", spin: "Frozen spin", joke: "Funny surprise" },
  energy: { crazy: "Crazy", smooth: "Smooth and classy" },
  music: { choose: "Let Lami choose", party: "Party beat", baila: "Baila", hiphop: "Hip-hop", deep: "Deep and classy", happy: "Happy", effects: "Only sounds" },
  month: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  weekday: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
};

export type Text = typeof en;

const si: Text = {
  nav: { home: "මුල් පිටුව", calendar: "කැලැන්ඩරය", make: "අලුත් පෝස්ට්", comments: "කමෙන්ට්", reports: "වාර්තා", settings: "සැකසුම්" },
  common: {
    save: "සේව් කරන්න", saved: "සේව් වුණා", next: "ඊළඟට", back: "ආපස්සට", skip: "දැනට එපා", more: "තව", less: "අඩු කරන්න", change: "වෙනස් කරන්න", close: "වහන්න", tryAgain: "ආයෙත් බලන්න",
    oops: "මගේ පැත්තෙන් වැරැද්දක් වුණා. ආයෙත් උත්සාහ කරන්න.", offline: "ඉන්ටර්නෙට් නැහැ වගේ. බලලා ආයෙත් උත්සාහ කරන්න.", optional: "ඕන නම් විතරක්", waitingMeta: "Meta අනුමැතිය එනකම් ඉන්නවා", signOut: "ඉවත් වෙන්න", language: "භාෂාව",
  },
  hello: {
    title: "හායි, මම ලාමි.", line: "ඔයාගේ කඩේට පෝස්ට් සහ වීඩියෝ හදන්නේ මම. ඔයා හා කිව්වම ඇති.", button: "Retexia එකෙන් ඇතුල් වෙන්න", note: "දැනට හැම Retexia ගිණුමකටම නොමිලේ.",
    chat1: "මේ ජූස් බ්ලෙන්ඩර් එකට පෝස්ට් එකක් ඕන", chat2: "හරි! විනාඩි කීපයක් දෙන්න.",
  },
  closed: { title: "මේ ගිණුමෙන් දැනට ලාමි අරින්න බැහැ.", line: "වෙන Retexia ගිණුමක් තියෙනවා නම් ඒකෙන් ඇතුල් වෙන්න. වැරදීමක් නම් support@retexia.com එකට ලියන්න.", who: "ඔයා ඇතුල් වෙලා ඉන්නේ", button: "Retexia එකට යන්න", other: "වෙන ගිණුමකින් ඇතුල් වෙන්න" },
  setup: {
    step: "පියවර {all}න් {n}",
    shopSay: "හමුවුණ එක සතුටක්! ඔයාගේ කඩේ ගැන කියන්න.", shopName: "කඩේ නම", shopNameHint: "හැම පෝස්ට් එකකම මේ නම යනවා", about: "මොනවද විකුණන්නේ?", aboutHint: "තෑගි, කුස්සියේ බඩු, සෙල්ලම් බඩු…", phone: "ඕඩර් ගන්න ෆෝන් නම්බර් එක", language: "පෝස්ට් වල භාෂාව",
    logoSay: "ලෝගෝ එකක් තියෙනවද?", logoPick: "ලෝගෝ එක තෝරන්න", logoChange: "වෙන එකක් තෝරන්න",
    productSay: "විකුණන පළමු දේ පෙන්නන්න.", productSub: "පැහැදිලි ෆොටෝ එකක් ඇති. ඔයාගේ බඩුව මම වෙනස් කරන්නේ නැහැ.",
  },
  product: {
    rs: "රු. {n}",
    add: "බඩුවක් එකතු කරන්න", photo: "ෆොටෝ එක", photoPick: "ෆොටෝ එකක් ගන්න හරි තෝරන්න", name: "බඩුවේ නම", price: "මිල (රු.)", facts: "ඇත්ත විස්තර", factsHint: "සයිස් එක, පාට, වැඩ කරන විදිය, ඩිලිවරි ගාණ…", factsNote: "මෙතන තියෙන දේ විතරයි මම ලියන්නේ. බොරු දාන්නේ නැහැ.",
    save: "බඩුව සේව් කරන්න", remove: "හංගන්න", removed: "හැංගුවා. පරණ පෝස්ට් එහෙමම තියෙනවා.", empty: "තාම බඩු නැහැ.", photoFirst: "මුලින්ම ෆොටෝ එකක් දාන්න.",
  },
  make: {
    say: "අද මොකක්ද පෝස්ට් කරන්නේ?", pick: "බඩුවක් තෝරන්න", wishSay: "විශේෂ දෙයක් තියෙනවද?", wish: "ඔයාට ඕන දේ ඔයාගේ වචන වලින් කියන්න", wishHint: "උදා: කුස්සියේ මේසෙක උඩ පෙන්නන්න, හිනා යන විදියට", wishOptional: "නැත්නම් හිස්ව තියන්න. මම හිතලා හදන්නම්.",
    button: "පෝස්ට් එක හදන්න", sending: "යවනවා…", leftOne: "මේ මාසෙට තව පෝස්ට් {n}යි", size: "සයිස් එක", style: "පෙනුම", mood: "හැඟීම", language: "භාෂාව", headline: "ඔයාගේම මාතෘකාව", headlineHint: "හිස්ව තිබ්බොත් මම ලියන්නම්", buyers: "ගන්නේ කවුද?", buyersHint: "අම්මලා, ළමයි, කඩ හිමියෝ…",
  },
  wait: {
    you: "{p} එකට පෝස්ට් එකක් හදන්න", youRedo: "{p} එක ආයෙත් හදන්න", youVideo: "{p} එක වීඩියෝ එකක් කරන්න",
    waiting: "හරි! දැන් පටන් ගන්නවා…", thinking: "අදහස් හිතලා හොඳම එක තෝරනවා…", drawing: "දැන් අඳිනවා. වැඩිපුරම වෙලා යන්නේ මේකට…", checking: "වැරදි තියෙනවද කියලා හැම වචනෙම ආයෙත් කියවනවා…",
    videoThinking: "පිස්සු හැදෙන මූව් එකක් හිතනවා…", videoDrawing: "දැන් වීඩියෝ එක හදනවා. වැඩිපුරම වෙලා යන්නේ මේකට…", videoChecking: "හොඳද කියලා බලනවා…",
    s1: "හිතනවා", s2: "අඳිනවා", s2v: "හදනවා", s3: "බලනවා", leave: "මේ පිටුව වහන්න පුළුවන්. මම දිගටම වැඩ කරනවා. ඉවර වුණාම මුල් පිටුවේ තියෙයි.", usual: "සාමාන්‍යයෙන් විනාඩි 2 - 5", usualVideo: "සාමාන්‍යයෙන් විනාඩි 4 - 12", time: "විනාඩි {m} තත්පර {s}",
  },
  result: {
    say: "මෙන්න! කොහොමද?", saySure: "හැම වචනෙම ආයෙත් කියෙව්වා. ඔක්කොම හරි.", notSure: "හා කියන්න කලින් හොඳට කියවලා බලන්න.", notSureWords: "මේ වචන මට පැහැදිලිව කියවන්න බැරි වුණා:", failed: "මේක හදාගන්න බැරි වුණා.", failedKeep: "ඒ උත්සාහය හරි ගියේ නැහැ. ඒ නිසා පරණ පින්තූරේ තියාගත්තා.", free: "මේ මාසේ ගාණෙන් අඩු වුණේ නැහැ.",
    approve: "හා, හොඳයි", approved: "{d} දවසට හරි", approvedSay: "නියමයි, කැලැන්ඩරේට දැම්මා.", approvedNote: "මට තාම ෆේස්බුක් එකට දාන්න බැහැ. ඩවුන්ලෝඩ් කරලා ඒ දවසේ ඔයා දාන්න.", day: "දවස වෙනස් කරන්න", unapprove: "හා කිව්ව එක අයින් කරන්න",
    redo: "ආයෙත් හදන්න", simple: "තව සරලව", detailed: "තව විස්තර එක්ක", move: "වීඩියෝ එකක් කරන්න", download: "ඩවුන්ලෝඩ්", downloadVideo: "වීඩියෝ එක ඩවුන්ලෝඩ්", copy: "කැප්ෂන් එක කොපි කරන්න", copied: "කොපි වුණා", caption: "කැප්ෂන් එක", redosLeft: "මේ මාසෙට තව {n} පාරක් ආයෙත් හදන්න පුළුවන්", picture: "පින්තූරේ", video: "වීඩියෝ", videoNotSure: "මේ වීඩියෝ එක ගැන මට හරියටම සතුටු නැහැ. පාවිච්චි කරන්න කලින් බලන්න.", videoFailed: "මේ පාර වීඩියෝ එක හරි ගියේ නැහැ.",
  },
  move: {
    say: "කොහොමද හෙලවෙන්න ඕන?", sub: "තත්පර 5යි, සද්දෙත් එක්ක.", motion: "මූව් එක", energy: "වේගය", music: "මියුසික්", button: "වීඩියෝ එක හදන්න", left: "මේ මාසෙට තව වීඩියෝ {n}යි", notTall: "වීඩියෝ වලට දිග පින්තූරයක් ඕන.", notTallSub: "මේ පෝස්ට් එක දිග (9:16) නැහැ. මේ බඩුවටම දිග එකක් හදලා ඊට පස්සේ වීඩියෝ එකක් කරන්න පුළුවන්.", makeTall: "දිග එකක් හදන්න", quality: "ටෙස්ට් කොලිටි: ටිකක් බොඳයි, බලන්න හොඳයි.",
  },
  home: {
    hi: "හායි {name}!", none: "ඔයා එනකම් ඉන්න දෙයක් නැහැ.", one: "පෝස්ට් 1ක් ඔයා හා කියනකම් ඉන්නවා.", many: "පෝස්ට් {n}ක් ඔයා හා කියනකම් ඉන්නවා.", first: "පළමු පෝස්ට් එක හදමුද?", firstSub: "බඩුවක් තෝරලා, ඕන දේ කියන්න. ඉතුරු ටික මම කරන්නම්.",
    waiting: "ඔයා හා කියනකම් ඉන්නේ", working: "මම දැන් හදන්නේ", failed: "හරි ගියේ නැහැ", left: "මේ මාසෙට ඉතුරු", posts: "පෝස්ට්", redos: "ආයෙත් හදන්න", videos: "වීඩියෝ", of: "{n}න්", next: "ඊළඟට තියෙන්නේ", button: "අලුත් පෝස්ට් එකක්", look: "බලන්න",
  },
  calendar: { say: "ඔයාගේ මාසේ", empty: "මේ මාසෙට හා කියපු පෝස්ට් තාම නැහැ.", emptySub: "ඔයා හා කිව්වම මම මෙතනට දානවා.", today: "අද", prev: "කලින් මාසේ", next: "ඊළඟ මාසේ", note: "මට තාම ඉබේම පෝස්ට් කරන්න බැහැ. Meta අනුමැතියෙන් පස්සේ ඒක පටන් ගන්නවා." },
  settings: {
    say: "ඔයා කැමති විදිය කියන්න.", shop: "ඔයාගේ කඩේ", logo: "ලෝගෝ එක", products: "බඩු", style: "ඔයාගේ පෙනුම", rules: "ඔයාගේ නීති", rulesHint: "උදා: රතු පාට එපා. හැම වෙලේම නුවර ලිපිනය දාන්න.", languages: "භාෂා", appLanguage: "ලාමි කතා කරන්නේ", postLanguage: "පෝස්ට් වල භාෂාව", save: "වෙනස්කම් සේව් කරන්න", unsaved: "සේව් නොකරපු වෙනස්කම් තියෙනවා", connect: "ෆේස්බුක් සහ ඉන්ස්ටග්‍රෑම්", connectNote: "Meta අපිව අනුමත කළාට පස්සේ ඔයාගේ පේජ් එක සම්බන්ධ කරන්න පුළුවන්.",
  },
  comments: { say: "කමෙන්ට් සහ මැසේජ් වලට මෙතනින් උත්තර දෙන්නම්.", sub: "තාම බැහැ. මුලින්ම Meta එක Retexia අනුමත කරන්න ඕන.", l1: "සිංහල, ඉංග්‍රීසි සහ සිංග්ලිෂ් වලින් උත්තර දෙනවා", l2: "ඔයාගේ ඇත්ත මිල සහ විස්තර විතරයි කියන්නේ", l3: "අමාරු ප්‍රශ්න ඔයාට එවනවා", empty: "පෙන්නන්න මැසේජ් නැහැ. ඔයාගේ පේජ් එක තාම සම්බන්ධ නැහැ." },
  reports: { say: "හොඳට ගියේ මොනවද කියලා හැම සතියෙම කියන්නම්.", sub: "තාම බැහැ. මුලින්ම Meta එක Retexia අනුමත කරන්න ඕන.", l1: "මිනිස්සු කැමති වුණ පෝස්ට්", l2: "බූස්ට් කරන්න වටින පෝස්ට් එක සහ හේතුව", l3: "ඔයා හා කියන්නේ නැතුව සල්ලි වියදම් කරන්නේ නැහැ", empty: "පෙන්නන්න ගණන් නැහැ. බොරු ගණන් දාන්නේ නැහැ." },
  problem: {
    no_shop: "ඔයාගේ කඩේ හොයාගන්න බැහැ. ආයෙත් ඇතුල් වෙන්න.", bad_order: "මොකක් හරි අඩුයි. ආයෙත් උත්සාහ කරන්න.", no_post: "ඒ පෝස්ට් එක හොයාගන්න බැහැ.", no_product: "මුලින්ම බඩුවක් තෝරන්න.", not_tall: "වීඩියෝ වලට දිග පින්තූරයක් (9:16) ඕන.",
    limit_post: "මේ මාසේ පෝස්ට් ඔක්කොම ඉවරයි. 1 වෙනිදා අලුත් ඒවා එනවා.", limit_redo: "මේ මාසේ ආයෙත් හදන වාර ඉවරයි. 1 වෙනිදා අලුත් ඒවා එනවා.", limit_video: "මේ මාසේ වීඩියෝ ඉවරයි. 1 වෙනිදා අලුත් ඒවා එනවා.", too_many_failed: "අද ගොඩක් දේවල් වැරදුණා. ඒ නිසා පොඩි විවේකයක් ගන්නවා. හෙට ආයෙත් බලන්න, නැත්නම් Retexia එකට කියන්න.",
    not_started: "පටන් ගන්න බැරි වුණා. ආයෙත් උත්සාහ කරන්න.", too_slow: "වෙලාව වැඩි වුණ නිසා නැවැත්තුවා. ආයෙත් උත්සාහ කරන්න.", not_saved: "හැදුවා, ඒත් සේව් කරගන්න බැරි වුණා. ආයෙත් උත්සාහ කරන්න.", busy: "පින්තූර හදන එක ගොඩක් කාර්යබහුලයි. විනාඩි කීපෙකින් ආයෙත් බලන්න.", made: "මේ පාර හොඳ එකක් හදාගන්න බැරි වුණා. ආයෙත් උත්සාහ කරන්න.",
    photo: "JPG, PNG හරි WebP ෆොටෝ එකක් තෝරන්න.", photoBig: "ෆොටෝ එක ලොකු වැඩියි. පොඩි එකක් තෝරන්න.", name: "නමක් ලියන්න.", shopName: "කඩේ නම ලියන්න.", phone: "ෆෝන් නම්බර් එකක් ලියන්න.",
    limit_answers: "මේ මාසේ මගේ උත්තර ඔක්කොම ඉවරයි. 1 වෙනිදා අලුත් ඒවා එනවා.", full_today: "අද ගොඩක් කඩවල් මාව පාවිච්චි කළා. අදට ඉවරයි. හෙට ආයෙත් එන්න.", no_credits: "දැනට මගේ ක්‍රෙඩිට් ඉවරයි. Retexia එකෙන් ආයෙත් දානකම් ටිකක් ඉන්න.", no_thinking: "දැන් හිතාගන්න බැරි වුණා. විනාඩියකින් ආයෙත් බලන්න.", thinking_busy: "පොඩ්ඩක් ඉන්න, මම ඒක කරන ගමන්.",
    week_full: "ඊළඟ දවස් 7 දැනටමත් පිරිලා.", too_many: "මට තියාගන්න පුළුවන් උපරිමය මෙච්චරයි. කලින් කීපයක් අයින් කරන්න.", empty: "මුලින්ම මොනවා හරි ලියන්න.", too_late: "Meta එකෙන් උත්තර දෙන්න දෙන්නේ පැය 24ක් විතරයි. කස්ටමර් ආයෙත් ලියන්න ඕන.", no_chat: "ඒ චැට් එක හොයාගන්න බැහැ.", no_comment: "ඒ කමෙන්ට් එක දැනටමත් ඉවරයි.",
    design_sinhala: "මේ ඩිසයින් එක දැනට සිංහල පෝස්ට් වලට විතරයි. සිංහල තෝරන්න, නැත්නම් සරල පෙනුමක් ගන්න.", not_live: "යවන එක තාම ඔන් නැහැ. Meta අනුමැතියෙන් පස්සේ පටන් ගන්නවා.", reconnect: "මේ පේජ් එක හරි නම්බර් එක තාම සම්බන්ධ කරලා නැහැ.", past: "ඒ දවස ගියා.", title: "පොඩි මාතෘකාවක් ලියන්න.", faq: "ප්‍රශ්නෙයි උත්තරෙයි දෙකම ලියන්න.", dates: "අන්තිම දවස පළවෙනි දවසට පස්සේ වෙන්න ඕන.", day: "දවසක් තෝරන්න.", time: "වෙලාවක් තෝරන්න.",
  },
  size: { post: "පෝස්ට්", tall: "ස්ටෝරි / රීල්", square: "හතරැස්" },
  mood: { funny: "හිනා යන", warm: "ආදරණීය", cool: "ප්‍රිමියම්", offer: "ලොකු ඕෆර්" },
  lang: { Sinhala: "සිංහල", English: "ඉංග්‍රීසි" },
  style: { choose: "හැම වෙලේම අලුත් පෙනුමක්", clean: "සරල සහ පිරිසිදු", full: "විස්තර පිරුණු", dark: "අඳුරු ලක්ෂරි", bright: "දීප්තිමත්, විහිළු", paper: "කඩදාසි කැපුම්", photo: "ඇත්ත ෆොටෝ", bold: "ලොකු තද අකුරු" },
  motion: { surprise: "ලාමි තෝරන්න", mix: "පිස්සු මික්ස්", shapes: "හැඩතල කුණාටුව", splash: "දියර විසිරිල්ල", burst: "පිපිරිලා බහිනවා", zoom: "ලොකු සූම් අවුට්", drop: "උඩ ඉඳන් වැටෙනවා", cut: "කඩදාසි කැපෙනවා", fly: "ඇතුළෙන් පියාඹනවා", spin: "නතර කරලා කරකවනවා", joke: "විහිළු පුදුමය" },
  energy: { crazy: "පිස්සු", smooth: "සන්සුන්, ලස්සන" },
  music: { choose: "ලාමි තෝරන්න", party: "පාටි බීට්", baila: "බයිලා", hiphop: "හිප් හොප්", deep: "ගැඹුරු", happy: "සතුටු", effects: "සද්ද විතරක්" },
  month: ["ජනවාරි", "පෙබරවාරි", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි", "ජූලි", "අගෝස්තු", "සැප්තැම්බර්", "ඔක්තෝබර්", "නොවැම්බර්", "දෙසැම්බර්"],
  weekday: ["ස", "අ", "බ", "බ්‍ර", "සි", "සෙ", "ඉ"],
};

export const text = (lang: Lang): Text => (lang === "si" ? si : en);

/** "{n} posts left" + { n: 4 } → "4 posts left" */
export const fill = (s: string, values: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));

/** A problem from the database, n8n or an action, as a sentence in the person's language. Never a raw error. */
export function problemText(t: Text, problem: string | null | undefined): string {
  if (!problem) return t.common.oops;
  if (problem in t.problem) return t.problem[problem as keyof Text["problem"]];
  if (/\b402\b|credit|insufficient|balance/i.test(problem)) return t.problem.no_credits;
  if (/busy|minute|demand|later/i.test(problem)) return t.problem.busy;
  return t.problem.made;
}
