import { cn } from "@retexia/ui";
import { ArrowRight, BarChart3, CalendarDays, Check, EyeOff, Hand, MessagesSquare, PartyPopper, ShieldCheck, ShoppingBag } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import cactus from "@/components/lami/example/cactus.jpg";
import film from "@/components/lami/example/film.jpg";
import { Film, LiveDemo } from "@/components/lami/example/show";
import { Face } from "@/components/lami/face";
import { LangSwitch } from "@/components/lami/lang-switch";
import { ChannelMark } from "@/components/lami/panel/bits";
import { todayInSriLanka } from "@/lib/lami/day";
import { webUrl } from "@/lib/env";
import { pageLang, pageT } from "@/lib/lami/lang";
import { special } from "@/lib/lami/occasions";
import { addDays } from "@/lib/lami/plan";
import { shortDay } from "@/lib/lami/words";

/** The first page for visitors who aren't signed in. The sign-in itself is Retexia's (www.retexia.com/login). */
export default async function Hello() {
  const [t, lang] = await Promise.all([pageT(), pageLang()]), today = todayInSriLanka(), days = special(today, addDays(today, 120)).slice(0, 4);
  const signUp = `${webUrl()}/signup?next=${encodeURIComponent("https://lami.retexia.com")}`;
  const start = <a href={signUp} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-white px-7 text-[17px] font-semibold text-[#14213d] shadow-[0_16px_40px_#0b1f5a66] transition-transform hover:-translate-y-0.5">{t("Start free", "නොමිලේ පටන් ගන්න")}<ArrowRight size={20} aria-hidden /></a>;
  const signIn = <a href="/auth/start?next=/" className="inline-flex min-h-14 items-center px-2 text-[17px] font-semibold text-white underline decoration-white/60 underline-offset-4 hover:decoration-white">{t("I have an account", "මට ගිණුමක් තියෙනවා")}</a>;
  const day: [string, string, string][] = [
    ["7:30", t("Plans the day", "දවස සැලසුම් කරනවා"), t("Checks your products, offers and the Sri Lankan calendar.", "ඔයාගේ බඩු, ඕෆර්ස්, ලංකාවේ විශේෂ දවස් බලනවා.")],
    ["9:10", t("Shows you a post", "පෝස්ට් එකක් පෙන්නනවා"), t("You say yes, or tell him what to change.", "ඔයා හරි කියනවා, නැත්නම් වෙනස් කරන්න කියනවා.")],
    ["13:45", t("Answers a customer", "කස්ටමර් කෙනෙක්ට උත්තර දෙනවා"), t("In Sinhala, Singlish or English, with your real price.", "සිංහල, Singlish, English වලින්, ඔයාගේ ඇත්ත මිල එක්ක.")],
    ["18:30", t("Posts at the right time", "හරි වෙලාවට පෝස්ට් කරනවා"), t("Then he looks after the comments.", "ඊට පස්සේ කමෙන්ට් බලාගන්නවා.")],
    ["23:20", t("Takes an order", "ඕඩර් එකක් ගන්නවා"), t("You are asleep. The name, phone and address are already saved.", "ඔයා නිදි. නම, ෆෝන්, ලිපිනය සේව් වෙලා ඉවරයි.")],
  ];
  return (
    <main className="overflow-hidden">
      <section className="l-hero !rounded-none">
        <div className="mx-auto max-w-[1180px] px-5 md:px-10">
          <div className="flex items-center justify-between py-5"><span className="flex items-center gap-2.5 text-[20px] font-semibold [font-family:var(--l-head)]"><span className="grid size-9 place-items-center rounded-full bg-white"><Face size={26} /></span>Lami <span className="text-[15px] font-normal text-white/85">{t("by Retexia", "Retexia වෙතින්")}</span></span><span className="[&_.l-link]:!text-white"><LangSwitch /></span></div>
          <div className="grid items-center gap-14 pt-8 pb-16 lg:grid-cols-[1.15fr_1fr] lg:gap-10 lg:pt-12 lg:pb-24">
            <div className="grid gap-6">
              <h1 className={cn("leading-[1.04] font-semibold", lang === "si" ? "text-[clamp(34px,7.4vw,60px)] !leading-[1.25]" : "text-[clamp(44px,10.5vw,82px)]")}>{t("Your social media, done by Lami.", "ඔයාගේ සෝෂල් මීඩියා, ලාමි බලාගන්නවා.")}</h1>
              <p className="max-w-[34ch] text-[clamp(18px,2.4vw,22px)] leading-relaxed text-white/95">{t("He makes the posts, answers the comments, replies on WhatsApp, Messenger and Instagram, and takes the orders. You just say yes.", "පෝස්ට් හදනවා, කමෙන්ට් වලට උත්තර දෙනවා, WhatsApp, Messenger, Instagram බලාගන්නවා, ඕඩර්ස් ගන්නවා. ඔයා හරි කිව්වම ඇති.")}</p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">{start}{signIn}<span className="flex items-center gap-2" aria-label="WhatsApp, Messenger, Instagram">{(["whatsapp", "facebook", "instagram"] as const).map((k) => <ChannelMark key={k} kind={k} size={32} />)}</span></div>
              <p className="max-w-[46ch] text-[15px] text-white/90">{t("Free for now, no card needed. Today he makes your posts and plans your week. Live posting and answering open after Meta's approval.", "දැනට නොමිලේ, කාඩ් එකක් ඕන නැහැ. අද ඉඳන් පෝස්ට් හදලා සතිය සැලසුම් කරනවා. ඇත්තටම පෝස්ට් කරන එක සහ උත්තර දෙන එක Meta අනුමැතියෙන් පස්සේ ඇරෙනවා.")}</p>
            </div>
            <LiveDemo />
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1180px] gap-20 px-5 py-20 md:px-10 lg:gap-28 lg:py-28">
        <section className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
          <div className="grid gap-5"><Big>{t("Posts people stop for", "මිනිස්සු නවත්තන පෝස්ට්")}</Big><Text>{t("One phone photo is enough. Lami finds a funny idea, makes the picture, writes the Sinhala, then reads every word again before he shows you.", "ෆෝන් එකෙන් ගත්ත එක ෆොටෝ එකක් ඇති. ලාමි හිනා යන අදහසක් හොයලා, පින්තූරේ හදලා, සිංහල ලියලා, හැම වචනෙම ආයෙත් කියවලා තමයි ඔයාට පෙන්නන්නේ.")}</Text><Text>{t("One tap turns it into a short video.", "එක පාරක් එබුවම ඒක පොඩි වීඩියෝ එකක් වෙනවා.")}</Text><p className="type-body text-ink-muted">{t("This poster and this video were made by Lami.", "මේ පෝස්ටරයයි වීඩියෝ එකයි හැදුවේ ලාමි.")}</p></div>
          <div className="relative mx-auto grid w-full max-w-[560px] grid-cols-2 items-end gap-4">
            <div className="aspect-[9/16] -rotate-2 overflow-hidden rounded-[22px] shadow-[0_30px_60px_-24px_#0b1f5a80]"><Image src={cactus} alt={t("Sinhala poster for a dancing cactus toy with its price", "නටන කැක්ටස් සෙල්ලම් බඩුවේ සිංහල පෝස්ටරය")} placeholder="blur" sizes="(width < 48rem) 45vw, 270px" className="size-full object-cover" /></div>
            <div className="mb-8 aspect-[9/16] rotate-2 overflow-hidden rounded-[22px] bg-surface-sunk shadow-[0_30px_60px_-24px_#0b1f5a80]"><Film poster={film.src} label={t("Short video of the dancing cactus toy", "නටන කැක්ටස් එකේ පොඩි වීඩියෝ එක")} /></div>
          </div>
        </section>

        <section className="grid gap-8">
          <div className="flex flex-wrap items-end justify-between gap-3"><Big>{t("One helper. The whole job.", "එක උදව්කාරයයි. මුළු වැඩේම.")}</Big><p className="type-body text-ink-muted">{t("The small pictures are examples.", "පොඩි පින්තූර උදාහරණ.")}</p></div>
          <div className="grid gap-4 md:grid-cols-6">
            <Tile wide icon={<MessagesSquare />} title={t("One inbox for everything", "ඔක්කොම මැසේජ් එක තැනක")} text={t("WhatsApp, Messenger and Instagram together. Lami answers in the customer's own language and remembers what they like.", "WhatsApp, Messenger, Instagram එකට. කස්ටමර්ගේ භාෂාවෙන්ම උත්තර දෙනවා, එයා කැමති දේ මතක තියාගන්නවා.")}>
              {([["whatsapp", "මේක නුවරට එවන්න පුළුවන්ද?", t("Answered", "උත්තර දුන්නා")], ["facebook", "Do you have it in pink?", t("Answered", "උත්තර දුන්නා")], ["instagram", "40ක් ගත්තොත් අඩු කරනවද?", t("Needs you", "ඔයා ඕන")]] as const).map(([on, say, state], i) => <Line key={on}><ChannelMark kind={on} size={26} /><span className="min-w-0 flex-1 truncate">{say}</span><Tag tone={i === 2 ? "wait" : "ok"}>{state}</Tag></Line>)}
            </Tile>
            <Tile wide icon={<ShoppingBag />} title={t("Orders without typing", "ටයිප් කරන්නේ නැතුව ඕඩර්ස්")} text={t("Name, phone, address and product go straight into your order list, ready for the courier.", "නම, ෆෝන්, ලිපිනය, බඩුව කෙලින්ම ඕඩර් ලිස්ට් එකට. කුරියර් එකට දෙන්න ලෑස්තියි.")}>
              <Line><Image src={cactus} alt="" sizes="56px" className="size-12 rounded-md object-cover object-bottom" /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{t("1 × Dancing cactus", "1 × නටන කැක්ටස්")}</span><span className="block truncate text-ink-muted">Nimal · 077 123 4567 · Kandy</span></span><Tag tone="ok">{t("New", "අලුත්")}</Tag></Line>
              <div className="flex flex-wrap gap-2">{[t("Confirmed", "තහවුරුයි"), t("Packed", "පැක් කළා"), t("Sent", "යැව්වා"), t("Delivered", "ලැබුණා")].map((x, i) => <span key={x} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13.5px]", i < 2 ? "bg-brand text-on-brand" : "bg-surface-sunk text-ink-muted")}>{i < 2 ? <Check size={13} strokeWidth={3} aria-hidden /> : null}{x}</span>)}</div>
            </Tile>
            <Tile icon={<EyeOff />} title={t("Clean comments", "පිරිසිදු කමෙන්ට්")} text={t("Hides spam and other sellers' numbers.", "ස්පෑම් සහ වෙන අයගේ නම්බර් හංගනවා.")}>
              <Line><span className="min-w-0 flex-1 truncate">{t("Loved it! 💙", "ගොඩක් ලස්සනයි! 💙")}</span><Tag tone="ok">{t("Thanked", "ස්තූති කළා")}</Tag></Line>
              <Line><span className="min-w-0 flex-1 truncate text-ink-muted line-through">Call me 07X XXX XXXX</span><Tag>{t("Hidden", "හැංගුවා")}</Tag></Line>
            </Tile>
            <Tile icon={<CalendarDays />} title={t("A full playlist", "පිරුණු ප්ලේලිස්ට් එකක්")} text={t("A week of ideas in one tap.", "සතියකට අදහස් එක පාරින්.")}>
              <div className="grid grid-cols-7 gap-1.5" aria-hidden>{(lang === "si" ? ["ස", "අ", "බ", "බ්‍ර", "සි", "සෙ", "ඉ"] : ["M", "T", "W", "T", "F", "S", "S"]).map((d, i) => <span key={i} className="grid justify-items-center gap-1.5 text-[12px] text-ink-muted">{d}<span className={cn("block h-14 w-full rounded-md", ["bg-brand", "bg-brand-soft", "bg-[#d53f8c]", "bg-brand-soft", "bg-[#12804a]", "bg-brand", "bg-brand-soft"][i])} /></span>)}</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-muted">{([["bg-brand", t("Post", "පෝස්ට්")], ["bg-[#d53f8c]", t("Video", "වීඩියෝ")], ["bg-[#12804a]", t("Offer", "ඕෆර්")]] as const).map(([c, x]) => <span key={x} className="inline-flex items-center gap-1.5"><i className={cn("size-2.5 rounded-full", c)} />{x}</span>)}</div>
            </Tile>
            <Tile icon={<BarChart3 />} title={t("Honest reports", "ඇත්ත රිපෝට්")} text={t("Real numbers and the real cost of every post.", "ඇත්ත ගණන්, හැම පෝස්ට් එකකම ඇත්ත වියදම.")}>
              <div className="flex h-[76px] items-end gap-1.5" aria-hidden>{[30, 44, 36, 58, 50, 72, 64, 88, 80, 100].map((h, i) => <span key={i} className={cn("flex-1 rounded-t-[4px]", i > 6 ? "bg-brand" : "bg-brand-soft")} style={{ height: `${h}%` }} />)}</div>
            </Tile>
          </div>
        </section>

        <section className="grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <div className="grid content-start gap-5 lg:sticky lg:top-10"><Big>{t("A day with Lami", "ලාමි එක්ක දවසක්")}</Big><Text>{t("While you pack parcels, sleep or play with your kids.", "ඔයා පාර්සල් ඔතද්දී, නිදාගෙන ඉද්දී, ළමයි එක්ක සෙල්ලම් කරද්දී.")}</Text><Face size={120} mood="happy" /></div>
          <ol className="grid">{day.map(([time, title, text]) => <li key={time} className="grid grid-cols-[72px_minmax(0,1fr)] gap-4 border-t border-line py-6 last:border-b md:grid-cols-[110px_minmax(0,1fr)]"><span className="text-[20px] font-semibold text-brand tabular-nums [font-family:var(--l-head)] md:text-[26px]">{time}</span><span><span className="block text-[20px] font-semibold text-ink [font-family:var(--l-head)]">{title}</span><span className="mt-1 block text-[16.5px] leading-relaxed text-ink-muted">{text}</span></span></li>)}</ol>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="grid content-start gap-5 rounded-[22px] bg-brand-soft p-7 md:p-9"><PartyPopper size={28} className="text-brand" aria-hidden /><h2 className="text-[26px] leading-tight font-semibold text-ink">{t("He knows Sri Lanka", "ලංකාව ගැන දන්නවා")}</h2><ul className="grid gap-2.5">{days.map((d) => <li key={d.day + d.en} className="flex items-baseline justify-between gap-4 text-[16.5px] text-ink"><span>{lang === "si" ? d.si : d.en}</span><span className="shrink-0 text-ink-muted">{shortDay(d.day, lang)}</span></li>)}</ul><p className="type-body text-ink-muted">{t("Your posts are ready before the day comes.", "දවස එන්න කලින් පෝස්ට් ලෑස්තියි.")}</p></div>
          <div className="grid content-start gap-5 rounded-[22px] bg-surface-sunk p-7 md:p-9"><ShieldCheck size={28} className="text-success" aria-hidden /><h2 className="text-[26px] leading-tight font-semibold text-ink">{t("You stay the boss", "ලොක්කා ඔයා")}</h2><ul className="grid gap-3 text-[16.5px] leading-relaxed text-ink">{[t("Nothing is posted before you say yes, unless you switch on autopilot.", "ඔයා හරි කියනකන් මුකුත් පෝස්ට් වෙන්නේ නෑ. ඕන නම් විතරක් ඔටෝපයිලට් දාන්න."), t("He never invents prices, offers or reviews.", "මිල, ඕෆර්ස්, රිවීව්ස් තනියම හදන්නේ නෑ."), t("Hard questions and angry customers come to you.", "අමාරු ප්‍රශ්න, තරහ ගිය කස්ටමර්ස්ලා ඔයාට දෙනවා."), t("Only Meta's official way, so your page stays safe.", "Meta නිල ක්‍රමය විතරයි, ඒ නිසා පේජ් එක ආරක්ෂිතයි.")].map((x) => <li key={x} className="flex gap-3"><Hand size={18} aria-hidden className="mt-1 shrink-0 text-brand" />{x}</li>)}</ul></div>
        </section>
      </div>

      <section className="l-hero !rounded-none"><div className="mx-auto grid max-w-[1180px] justify-items-center gap-6 px-5 py-20 text-center"><span className="grid size-28 place-items-center rounded-full bg-white shadow-[0_16px_40px_#0b1f5a66]"><Face size={78} mood="happy" /></span><h2 className="max-w-[18ch] text-[clamp(32px,6vw,54px)] leading-tight font-semibold">{t("Ready when you are.", "ඔයා ලෑස්ති නම්, මමත් ලෑස්තියි.")}</h2>{start}</div></section>
      <footer className="mx-auto grid max-w-[1180px] gap-3 px-5 py-8 text-[15px] text-ink-muted md:px-10">
        <p className="max-w-[76ch] leading-relaxed">{t("To make a post, Lami sends your product photo and the details you typed to the AI services that draw and write it (kie.ai and OpenAI). Other shops can't see your things.", "පෝස්ට් එකක් හදද්දී, ඔයාගේ බඩුවේ ෆොටෝ එකයි ඔයා ටයිප් කරපු විස්තරයි ඒක අඳින සහ ලියන AI සේවා වලට (kie.ai, OpenAI) යවනවා. ඔයාගේ දේවල් වෙන කඩවලට පේන්නේ නැහැ.")}</p>
        <p className="flex flex-wrap gap-x-5 gap-y-1">{([["/lami", t("About Lami", "ලාමි ගැන")], ["/privacy", t("Privacy", "පෞද්ගලිකත්වය")], ["/terms", t("Terms", "කොන්දේසි")], ["/data-deletion", t("Delete my data", "මගේ දත්ත මකන්න")], ["/contact", t("Contact", "අමතන්න")]] as const).map(([to, x]) => <a key={to} href={`${webUrl()}${to}`} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink">{x}</a>)}</p>
      </footer>
    </main>
  );
}
const Big = ({ children }: { children: ReactNode }) => <h2 className="max-w-[18ch] text-[clamp(30px,5.4vw,50px)] leading-[1.12] font-semibold text-ink">{children}</h2>;
const Text = ({ children }: { children: ReactNode }) => <p className="max-w-[46ch] text-[18px] leading-relaxed text-ink-muted">{children}</p>;
const Tile = ({ wide, icon, title, text, children }: { wide?: boolean; icon: ReactNode; title: string; text: string; children: ReactNode }) => (
  <div className={cn("grid content-between gap-6 rounded-[22px] border border-line bg-surface-raised p-6 md:p-7", wide ? "md:col-span-3" : "md:col-span-2")}>
    <div className="grid gap-2.5"><span className="text-brand [&_svg]:size-7" aria-hidden>{icon}</span><h3 className="text-[21px] font-semibold text-ink">{title}</h3><p className="text-[16.5px] leading-relaxed text-ink-muted">{text}</p></div>
    <div className="grid gap-2.5">{children}</div>
  </div>
);
const Line = ({ children }: { children: ReactNode }) => <div className="flex min-w-0 items-center gap-3 rounded-[14px] bg-surface-sunk px-3.5 py-2.5 text-[15px] text-ink">{children}</div>;
const Tag = ({ tone, children }: { tone?: "ok" | "wait"; children: ReactNode }) => <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-ink", tone === "ok" ? "bg-success-soft" : tone === "wait" ? "bg-warning-soft" : "bg-surface-raised")}>{children}</span>;
