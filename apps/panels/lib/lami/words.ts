import type { Channel, Topic } from "./brain/types";
import type { Lang } from "./options";

/** Short pairs written where they are used: t("Inbox", "ඉන්බොක්ස්"). */
export type T = (en: string, si: string) => string;
export const pair = (lang: Lang): T => (en, si) => (lang === "si" ? si : en);

export const CHANNEL: Record<Channel, string> = { facebook: "Messenger", instagram: "Instagram", whatsapp: "WhatsApp" };
export const TOPIC: Record<Topic, [string, string]> = {
  product: ["Product", "බඩුව"], offer: ["Offer", "ඕෆර්"], tip: ["Useful tip", "ප්‍රයෝජනවත් දෙයක්"], question: ["Question", "ප්‍රශ්නයක්"], story: ["Shop story", "කඩේ කතාව"], occasion: ["Special day", "විශේෂ දවසක්"],
};
export const FORMAT = { post: ["Post", "පෝස්ට්"], story: ["Story", "ස්ටෝරි"], reel: ["Reel", "රීල්"] } as const;
export const ORDER = {
  new: ["New", "අලුත්"], confirmed: ["Confirmed", "තහවුරු කළා"], packed: ["Packed", "පැක් කළා"], sent: ["Sent", "යැව්වා"], delivered: ["Delivered", "ලැබුණා"], cancelled: ["Cancelled", "අවලංගුයි"],
} as const;
export const INTENT: Record<string, [string, string]> = {
  question: ["Asking a question", "ප්‍රශ්නයක් අහනවා"], price: ["Asking the price", "මිල අහනවා"], order: ["Wants to buy", "ගන්න කැමතියි"], delivery: ["Asking about delivery", "ඩිලිවරි ගැන අහනවා"], complaint: ["Has a problem", "ප්‍රශ්නයක් තියෙනවා"],
  greeting: ["Said hello", "හායි කිව්වා"], thanks: ["Said thanks", "ස්තූතියි කිව්වා"], not_interested: ["Not interested", "කැමති නෑ"], other: ["Something else", "වෙන දෙයක්"],
};
export const SPEAKS: Record<string, string> = { si: "සිංහල", sg: "Singlish", en: "English", ta: "தமிழ்" };

const COLOMBO = "Asia/Colombo";
const dayOf = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: COLOMBO });
/** 14:32 today, "28 Dec" before. Always the shop's own time, so server and phone agree. */
export function when(at: string, lang: Lang = "en") {
  const d = new Date(at);
  if (dayOf(d) === dayOf(new Date())) return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: COLOMBO });
  return shortDay(dayOf(d), lang);
}
export const clock = (at: string) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: COLOMBO });
const MON = { en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], si: ["ජන", "පෙබ", "මාර්", "අප්‍රේ", "මැයි", "ජූනි", "ජූලි", "අගෝ", "සැප්", "ඔක්", "නොවැ", "දෙසැ"] };
const WEEK = { en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], si: ["ඉරිදා", "සඳුදා", "අඟහරුවාදා", "බදාදා", "බ්‍රහස්පතින්දා", "සිකුරාදා", "සෙනසුරාදා"] };
export const shortDay = (day: string, lang: Lang = "en") => (lang === "si" ? `${MON.si[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8))}` : `${Number(day.slice(8))} ${MON.en[Number(day.slice(5, 7)) - 1]}`);
export const weekday = (day: string, lang: Lang = "en") => WEEK[lang][new Date(`${day}T00:00:00Z`).getUTCDay()]!;

type Ev = { what: string; details: Record<string, unknown> };
/** One line of "what Lami did", from what really happened. */
export function eventText(e: Ev, t: T): { text: string; href: string; tone: "good" | "you" | "bad" | "plain" } {
  const d = e.details, s = (k: string) => String(d[k] ?? "");
  switch (e.what) {
    case "needs_you": return { text: t(`${s("name") || "A customer"} needs you`, `${s("name") || "කස්ටමර් කෙනෙක්"} ඔයාව හොයනවා`), href: `/inbox?chat=${s("chat")}`, tone: "you" };
    case "order": return { text: t(`I took order #${s("number")}`, `මම #${s("number")} ඕඩර් එක ගත්තා`), href: "/orders", tone: "good" };
    case "comment_replied": return { text: t(`I answered a comment from ${s("author") || "someone"}`, `${s("author") || "කෙනෙක්"}ගේ කමෙන්ට් එකකට උත්තර දුන්නා`), href: "/comments?show=done", tone: "good" };
    case "comment_hidden": return { text: t(`I hid a comment from ${s("author") || "someone"}`, `${s("author") || "කෙනෙක්"}ගේ කමෙන්ට් එකක් හැංගුවා`), href: "/comments?show=done", tone: "plain" };
    case "approved": return { text: t(`You approved ${s("name")}`, `ඔයා ${s("name")} අනුමත කළා`), href: `/posts/${s("post")}`, tone: "plain" };
    case "planned": return { text: t(`I planned ${s("n")} posts for your week`, `මම සතියට පෝස්ට් ${s("n")}ක් සැලසුම් කළා`), href: "/calendar", tone: "good" };
    case "published": return { text: t(`I posted "${s("title")}"`, `මම "${s("title")}" පෝස්ට් කළා`), href: "/calendar", tone: "good" };
    case "publish_failed": return { text: t(`"${s("title")}" didn't go out: ${s("problem")}`, `"${s("title")}" යවන්න බැරි වුණා: ${s("problem")}`), href: "/calendar", tone: "bad" };
    case "step": return { text: t("I did what you asked in our chat", "චැට් එකේ ඔයා කියපු දේ මම කළා"), href: "/ask", tone: "plain" };
    default: return { text: e.what.replace(/_/g, " "), href: "/activity", tone: "plain" };
  }
}
