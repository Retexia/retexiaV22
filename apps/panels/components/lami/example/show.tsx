"use client";

import { cn } from "@retexia/ui";
import { Check, EyeOff, Pause, Play, ShoppingBag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Channel } from "@/lib/lami/brain/types";
import { CHANNEL } from "@/lib/lami/words";
import { Face } from "../face";
import { useT } from "../lang";
import { ChannelMark } from "../panel/bits";

type Line = { from: "out" | "in" | "note"; text: string };
const STEP = 1700, REST = 3;

/** An example of Lami at work, played line by line. It is a story, not a real customer, and the page says so. */
export function LiveDemo() {
  const t = useT();
  const scenes: { on: Channel; title: string; lines: Line[]; done: string }[] = [
    { on: "whatsapp", title: "WhatsApp", done: t("Order saved", "ඕඩර් එක සේව් වුණා"), lines: [
      { from: "out", text: "cactus eka keeyada?" }, { from: "in", text: "ආයුබෝවන්! 😊 නටන කැක්ටස් එක රු. 1,700යි. ඔයා කියන එකම ආපහු කියනවා! කීයක් ඕනද?" },
      { from: "out", text: "1k oni. Nimal, 0771234567, 12 Temple Road, Kandy" }, { from: "in", text: "හරි Nimal! කැක්ටස් 1ක්, 12 Temple Road, Kandy. රු. 1,700යි. හරිද?" }, { from: "out", text: "ow" }, { from: "note", text: t("Order #24 saved", "#24 ඕඩර් එක සේව් කළා") },
    ] },
    { on: "facebook", title: t("Comments", "කමෙන්ට්"), done: t("Comment answered", "කමෙන්ට් එකට උත්තර දුන්නා"), lines: [
      { from: "out", text: "Price?" }, { from: "in", text: "Rs 1,700 only! I sent you the details in Messenger 💙" }, { from: "out", text: "Same one cheaper, call 07X XXX XXXX" }, { from: "note", text: t("Hidden: another seller's number", "හැංගුවා: වෙන කෙනෙක්ගේ නම්බර් එකක්") },
    ] },
    { on: "instagram", title: "Instagram", done: t("Passed to you", "ඔයාට දුන්නා"), lines: [
      { from: "out", text: "Hi, can you do 40 pieces for a school with a special price?" }, { from: "in", text: "That sounds lovely! A special price is something the owner decides, so I'll ask right now." }, { from: "note", text: t("Lami called you", "ලාමි ඔයාට කතා කළා") },
    ] },
  ];
  const [at, setAt] = useState({ scene: 0, n: 1 }), [stop, setStop] = useState(false);
  const box = useRef<HTMLDivElement>(null), scene = scenes[at.scene]!, count = scene.lines.length;
  useEffect(() => { if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { const id = setTimeout(() => { setStop(true); setAt({ scene: 0, n: 99 }); }, 0); return () => clearTimeout(id); } }, []);
  useEffect(() => {
    if (stop) return;
    const id = setTimeout(() => setAt((a) => (a.n < count + REST ? { ...a, n: a.n + 1 } : { scene: (a.scene + 1) % 3, n: 1 })), STEP);
    return () => clearTimeout(id);
  }, [at, stop, count]);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [at]);
  const seen = scene.lines.slice(0, at.n), next = scene.lines[at.n], over = at.n >= count;
  return (
    <div className="relative mx-auto w-full max-w-[380px]">
      <div className="l-phone">
        <div className={cn("l-skin flex h-[520px] flex-col", scene.on)}>
          <div className="flex items-center gap-3 border-b border-black/10 px-5 pt-5 pb-3" style={{ background: "var(--bar)", color: "var(--bar-ink, #fff)" }}><span className="grid size-10 place-items-center rounded-full bg-white"><Face size={28} mood={over ? "happy" : "hi"} /></span><span className="min-w-0 flex-1 leading-tight"><span className="block text-[15px] font-semibold">{scene.title}</span><span className="block text-[12px]">{t("Lami answers", "උත්තර දෙන්නේ ලාමි")}</span></span><button type="button" onClick={() => setStop((s) => !s)} aria-label={stop ? t("Play the example", "උදාහරණය ප්ලේ කරන්න") : t("Pause the example", "උදාහරණය නවත්තන්න")} className="grid size-9 place-items-center rounded-full bg-black/10 focus-visible:focus-ring">{stop ? <Play size={15} fill="currentColor" aria-hidden /> : <Pause size={15} fill="currentColor" aria-hidden />}</button></div>
          <div ref={box} key={at.scene} className="l-chat min-h-0 flex-1 overflow-hidden px-3.5 py-4">
            {seen.map((l) => l.from === "note" ? <p key={l.text} className="l-noteline inline-flex items-center gap-1.5">{scene.on === "whatsapp" ? <ShoppingBag size={14} aria-hidden /> : scene.on === "facebook" ? <EyeOff size={14} aria-hidden /> : <Check size={14} aria-hidden />}{l.text}</p> : <div key={l.text} className={cn("l-msg", l.from)}>{l.text}</div>)}
            {next?.from === "in" ? <div className="l-msg in"><span className="l-dots" aria-hidden><i /><i /><i /></span></div> : null}
          </div>
          <div className="flex justify-center gap-2 bg-white p-3">{scenes.map((s, i) => <button key={s.on} type="button" onClick={() => setAt({ scene: i, n: stop ? 99 : 1 })} aria-label={CHANNEL[s.on]} aria-pressed={i === at.scene} className={cn("rounded-full p-1.5 transition-hover focus-visible:focus-ring", i === at.scene ? "bg-[#e6ecf8]" : "opacity-55 hover:opacity-100")}><ChannelMark kind={s.on} size={24} /></button>)}</div>
        </div>
      </div>
      <span className="absolute -top-3 left-6 rounded-full bg-white px-3 py-1 text-[12.5px] font-semibold text-[#14213d] shadow-soft">{t("Example", "උදාහරණයක්")}</span>
      <p aria-hidden className={cn("absolute right-[-6px] bottom-28 inline-flex items-center gap-2 rounded-full bg-white py-2 pr-4 pl-2 text-[14px] font-semibold text-[#14213d] shadow-[0_14px_34px_#0b1f5a59] transition-all duration-500 md:right-[-34px]", over ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0")}><span className="grid size-7 place-items-center rounded-full bg-[#12804a] text-white"><Check size={15} strokeWidth={3} /></span>{scene.done}</p>
    </div>
  );
}

/** A real Lami video, silent, played only while it is on the screen. */
export function Film({ poster, label }: { poster: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const o = new IntersectionObserver(([e]) => { if (e?.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.35 });
    o.observe(v);
    return () => o.disconnect();
  }, []);
  return <video ref={ref} src={new URL("./cactus.mp4", import.meta.url).toString()} poster={poster} muted loop playsInline preload="none" aria-label={label} className="size-full object-cover" />;
}
