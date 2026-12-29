"use client";

import { Badge, Button, Card, cn } from "@retexia/ui";
import { ArrowUp, BatteryFull, Brain, Hand, RotateCcw, ShoppingBag, Signal, Wifi } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { practiceMessage } from "@/app/lami/manager-actions";
import { WHY } from "@/lib/lami/brain/guard";
import type { Channel } from "@/lib/lami/brain/types";
import type { Chat, Message, Order } from "@/lib/lami/manager";
import { CHANNEL, clock, INTENT } from "@/lib/lami/words";
import { Face } from "../face";
import { useLang, useT } from "../lang";
import { ChannelMark, useAct } from "./bits";

export function TryLami({ shop, channel, chat, person, messages, orders, product }: { shop: { name: string; logo: boolean }; channel: Channel; chat: Chat | null; person: string | null; messages: Message[]; orders: Order[]; product: string }) {
  const t = useT(), lang = useLang(), router = useRouter(), i = lang === "si" ? 1 : 0;
  const { act, busy } = useAct();
  const [text, setText] = useState(""), [mine, setMine] = useState("");
  const who = useRef(person);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { who.current = person ?? who.current; }, [person]);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [messages.length, mine]);
  const send = async (said: string) => {
    if (!said.trim() || busy) return;
    who.current ??= `practice-${crypto.randomUUID()}`;
    setMine(said.trim());
    setText("");
    await act("say", () => practiceMessage({ channel, person: who.current, text: said }), undefined, (r) => { if (r.chat !== chat?.id) router.replace(`/try?on=${channel}&chat=${r.chat}`, { scroll: false }); });
    setMine("");
  };
  const short = product.split(" ").slice(0, 3).join(" ");
  const tries = [
    { say: `${short || "meka"} keeyada?`, why: t("Price in Singlish", "Singlish වලින් මිල") }, { say: "මේක නුවරට එවන්න පුළුවන්ද?", why: t("Delivery in Sinhala", "සිංහලෙන් ඩිලිවරි") },
    { say: `I want 2 ${product || "of these"}. Name Nimal, 0771234567, 12 Temple Road, Kandy`, why: t("A full order", "සම්පූර්ණ ඕඩර් එකක්") }, { say: "මට ආවේ කැඩිච්ච එකක්! සල්ලි ආපහු දෙන්න", why: t("An angry customer", "තරහ ගිය කස්ටමර් කෙනෙක්") },
    { say: "Can you give 50% off?", why: t("Asking for a discount", "ඩිස්කවුන්ට් එකක් ඉල්ලනවා") },
  ];
  const lastLami = [...messages].reverse().find((m) => m.who === "lami");
  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1"><h1 className="type-h1 text-ink">{t("Test Lami", "ලාමිව ටෙස්ට් කරන්න")}</h1><p className="max-w-2xl type-body text-ink-muted">{t("You are the customer. The answers are real, but nothing leaves this page.", "දැන් ඔයා කස්ටමර්. උත්තර ඇත්ත, ඒත් මුකුත් පිටට යන්නේ නෑ.")}</p></div>
        <nav className="flex gap-1 rounded-full bg-surface-sunk p-1" aria-label={t("App", "ඇප් එක")}>{(["whatsapp", "facebook", "instagram"] as const).map((c) => <Link key={c} href={`/try?on=${c}`} aria-current={c === channel ? "page" : undefined} className={cn("inline-flex min-h-9 items-center gap-2 rounded-full px-3 type-label transition-hover focus-visible:focus-ring", c === channel ? "bg-surface-raised text-ink shadow-soft" : "text-ink-muted hover:text-ink")}><ChannelMark kind={c} size={18} /><span aria-hidden className="max-sm:hidden">{CHANNEL[c]}</span></Link>)}</nav>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px_minmax(0,1fr)]">
        <Card as="section" className="grid gap-3 !p-5 max-lg:order-2">
          <h2 className="type-h3 text-ink">{t("Say something like this", "මේ වගේ දෙයක් කියන්න")}</h2>
          {tries.map((x) => <button key={x.say} type="button" disabled={Boolean(busy)} onClick={() => void send(x.say)} className="grid gap-0.5 rounded-md border border-line p-3 text-left transition-hover hover:border-brand hover:bg-brand-soft focus-visible:focus-ring disabled:opacity-60"><span className="type-small text-brand">{x.why}</span><span className="type-body text-ink">{x.say}</span></button>)}
        </Card>
        <div className="l-phone">
          <div className={cn("l-skin flex h-[640px] max-h-[max(400px,calc(100dvh-300px))] flex-col lg:max-h-[78dvh]", channel)}>
            <div className="flex items-center justify-between px-6 pt-2.5 pb-1 text-[12px] font-semibold" style={{ background: "var(--bar)", color: "var(--bar-ink, #fff)" }} aria-hidden><span className="tabular-nums">9:41</span><span className="flex gap-1.5"><Signal size={13} /><Wifi size={13} /><BatteryFull size={15} /></span></div>
            <div className="flex items-center gap-3 border-b border-black/10 px-4 py-2.5" style={{ background: "var(--bar)", color: "var(--bar-ink, #fff)" }}>
              <span className="grid size-9 place-items-center overflow-hidden rounded-full bg-white">{shop.logo ? (
                // eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route
                <img src="/media/logo/me?w=160" alt="" className="size-full object-contain p-0.5" />
              ) : <Face size={26} />}</span>
              <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-[15px] font-semibold">{shop.name}</span><span className="block text-[12px] opacity-90">{busy ? t("typing…", "ලියනවා…") : t("Lami answers", "උත්තර දෙන්නේ ලාමි")}</span></span>
              {messages.length ? <button type="button" onClick={() => { who.current = null; router.replace(`/try?on=${channel}`, { scroll: false }); }} className="grid size-9 place-items-center rounded-full hover:bg-black/10 focus-visible:focus-ring" aria-label={t("New customer", "අලුත් කස්ටමර් කෙනෙක්")}><RotateCcw size={16} aria-hidden /></button> : null}
            </div>
            <div ref={box} className="l-chat min-h-0 flex-1 overflow-y-auto px-3 py-4" role="log" tabIndex={0} aria-label={t("Practice chat", "පුහුණු චැට් එක")}>
              {messages.map((m) => m.who === "note" ? <p key={m.id} className="l-noteline">{t(`Order #${m.text} saved`, `#${m.text} ඕඩර් එක සේව් කළා`)}</p> : <div key={m.id} className={cn("l-msg", m.who === "customer" ? "out" : "in")}>{m.text}<small>{clock(m.at)}</small></div>)}
              {mine ? <div className="l-msg out">{mine}</div> : null}
              {busy ? <div className="l-msg in"><span className="l-dots" aria-label={t("Lami is typing", "ලාමි ලියනවා")}><i /><i /><i /></span></div> : null}
              {!messages.length && !mine ? <p className="m-auto max-w-[220px] text-center text-[14px] text-[#4b5563]">{t("Say hi in Sinhala, Singlish or English.", "සිංහල, Singlish හරි English වලින් හායි කියන්න.")}</p> : null}
            </div>
            <form className="flex items-center gap-2 bg-white p-2.5" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
              <input value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} aria-label={t("Your message as a customer", "කස්ටමර් විදිහට ඔයාගේ මැසේජ් එක")} placeholder={t("Message", "මැසේජ් එක")} className="min-h-11 min-w-0 flex-1 rounded-full bg-[#f0f2f5] px-4 text-[16px] text-[#101b20] outline-none placeholder:text-[#59636e] focus-visible:focus-ring" />
              <button disabled={Boolean(busy) || !text.trim()} aria-label={t("Send", "යවන්න")} className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-on-brand disabled:opacity-50 focus-visible:focus-ring"><ArrowUp size={20} aria-hidden /></button>
            </form>
          </div>
        </div>
        <Card as="section" className="grid gap-4 !p-5 max-lg:order-3" aria-live="polite">
          <h2 className="flex items-center gap-2 type-h3 text-ink"><Brain aria-hidden size={18} className="text-brand" />{t("What Lami is thinking", "ලාමි හිතන දේ")}</h2>
          {chat && lastLami ? (
            <>
              <dl className="grid gap-3 type-body">
                <div><dt className="type-small text-ink-muted">{t("The customer", "කස්ටමර්")}</dt><dd className="text-ink">{INTENT[chat.intent ?? "other"]?.[i]}</dd></div>
                <div><dt className="type-small text-ink-muted">{t("How close to buying", "ගන්න කොච්චර ළඟද")}</dt><dd className="flex items-center gap-3 text-ink"><span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-sunk" aria-hidden><span className="block h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${chat.heat}%` }} /></span><span className="tabular-nums">{chat.heat}%</span></dd></div>
                {chat.memo ? <div><dt className="type-small text-ink-muted">{t("He'll remember", "මතක තියාගන්නේ")}</dt><dd className="text-ink">{chat.memo}</dd></div> : null}
              </dl>
              {chat.status === "needs_you" || chat.why ? <p className="flex gap-2 rounded-md bg-warning-soft p-3 type-body text-ink"><Hand aria-hidden size={18} className="mt-0.5 shrink-0 text-warning" />{WHY[chat.why]?.[lang] ?? (chat.why || t("He would call you now.", "දැන් ඔයාට කතා කරනවා."))}</p> : null}
              {orders.map((o) => <Link key={o.id} href="/orders?show=practice" className="grid gap-1 rounded-md bg-success-soft p-3 focus-visible:focus-ring"><span className="flex items-center gap-2 type-label text-success"><ShoppingBag aria-hidden size={16} />{t(`Order #${o.number} saved`, `#${o.number} ඕඩර් එක සේව් වුණා`)}</span><span className="type-small text-ink">{o.qty} × {o.product_name} · {o.name} · {o.phone}</span></Link>)}
              <Button href="/brain#teach" variant="secondary" size="sm" className="justify-self-start">{t("Teach him a better answer", "හොඳ උත්තරයක් කියලා දෙන්න")}</Button>
            </>
          ) : chat && !busy ? <p className="type-body text-ink-muted">{chat.why ? (WHY[chat.why]?.[lang] ?? chat.why) : t("No answer yet.", "තාම උත්තරයක් නෑ.")}</p> : <p className="type-body text-ink-muted">{t("Send a message. Here you see what he understood, when he calls you, and the orders he takes.", "මැසේජ් එකක් යවන්න. එයා තේරුම් ගත්ත දේ, ඔයාට කතා කරන වෙලාව, ගන්න ඕඩර්ස් මෙතන පේනවා.")}</p>}
          <Badge className="justify-self-start">{t("Practice only", "පුහුණුවට විතරයි")}</Badge>
        </Card>
      </div>
    </div>
  );
}
