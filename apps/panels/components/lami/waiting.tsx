"use client";

import { Check, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { DesignKey } from "@/lib/lami/business";
import type { Step } from "@/lib/lami/options";
import { fill } from "@/lib/lami/text";
import { DesignPic } from "./designs";
import { Face, type Mood } from "./face";
import { useT, useText } from "./lang";

const MOOD: Record<string, Mood> = { waiting: "hi", thinking: "think", drawing: "draw", checking: "check" };
const ORDER = ["thinking", "drawing", "checking"];

/** Shows the real step from n8n, asked every 4 seconds. Nothing here is a guess or a fake progress bar. */
export function Waiting({ post, job, kind, step: first, since, you, ratio, picture, design, product }: { post: string; job: string; kind: "post" | "redo" | "video"; step: Step; since: string; you: string; ratio: number; picture: string | null; design: DesignKey | null; product: string | null }) {
  const t = useText(), say = useT();
  const router = useRouter();
  const [step, setStep] = useState<Step>(first);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [lost, setLost] = useState(false);
  const over = useRef(false);

  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 1000)));
    tick();
    const clock = setInterval(tick, 1000);
    const ask = async () => {
      if (over.current || document.hidden) return;
      try {
        const r = await fetch(`/status/${post}`, { cache: "no-store" });
        if (r.redirected || !r.ok) return setLost(true);
        const now = (await r.json()) as { job: string | null; step: Step | null };
        setLost(false);
        if (now.job !== job || now.step === "done" || now.step === "failed") {
          over.current = true;
          router.refresh();
        } else if (now.step) setStep(now.step);
      } catch {
        setLost(true);
      }
    };
    const poll = setInterval(ask, 4000);
    document.addEventListener("visibilitychange", ask);
    return () => { clearInterval(clock); clearInterval(poll); document.removeEventListener("visibilitychange", ask); };
  }, [post, job, since, router]);

  const video = kind === "video";
  const says: Record<string, string> = video
    ? { waiting: t.wait.waiting, thinking: t.wait.videoThinking, drawing: t.wait.videoDrawing, checking: t.wait.videoChecking }
    : { waiting: t.wait.waiting, thinking: t.wait.thinking, drawing: t.wait.drawing, checking: t.wait.checking };
  const names = [t.wait.s1, video ? t.wait.s2v : t.wait.s2, t.wait.s3];
  const at = ORDER.indexOf(step);

  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(220px,340px)] md:gap-10">
      <div className="grid gap-4">
        <p className="l-you">{you}</p>
        <div className="l-talk" role="status">
          <Face mood={MOOD[step] ?? "think"} size={84} />
          <div className="l-bubble" key={step}>
            <h1>{says[step] ?? says.waiting}</h1>
            <span className="l-dots mt-3 inline-block" aria-hidden="true"><i /><i /><i /></span>
          </div>
        </div>
        <ol className="grid grid-cols-3 gap-2">
          {names.map((name, i) => (
            <li key={name} aria-current={i === at ? "step" : undefined} className="grid justify-items-center gap-2 rounded-md px-1 py-3 text-center text-[15px] font-semibold" style={i <= at ? { background: "var(--l-white)" } : { color: "var(--l-soft)" }}>
              <span className="grid size-9 place-items-center rounded-full" style={{ background: i < at ? "var(--l-ink)" : i === at ? "var(--l-blue)" : "var(--l-sky)", color: i <= at ? "#fff" : "var(--l-soft)" }}>
                {i < at ? <Check size={20} strokeWidth={3} aria-hidden /> : i + 1}
              </span>
              {name}
            </li>
          ))}
        </ol>
        <p className="l-note">
          {seconds === null ? null : <><span className="tabular-nums">{fill(t.wait.time, { m: Math.floor(seconds / 60), s: seconds % 60 })}</span> · </>}
          {video ? t.wait.usualVideo : t.wait.usual}
        </p>
        {lost ? <p className="l-problem" role="alert">{t.common.offline}</p> : null}
        <p>{t.wait.leave}</p>
        {video ? null : (
          <section className="mt-2 grid gap-3 rounded-lg bg-surface-sunk p-5">
            <h2 className="flex items-center gap-2 type-h3 text-ink"><ShieldCheck aria-hidden size={18} className="text-brand" />{say("Before you see it, I check", "ඔයාට පෙන්නන්න කලින් මම බලනවා")}</h2>
            <ul className="grid gap-2 type-body text-ink-muted sm:grid-cols-2">
              {[say("Every word, letter by letter", "හැම වචනයක්ම, අකුරෙන් අකුරට"), say("Your price and phone number", "ඔයාගේ මිල සහ ෆෝන් නම්බර් එක"), say("The product looks like your photo", "බඩුව ඔයාගේ ෆොටෝ එක වගේමද කියලා"), say("Nothing you didn't tell me", "ඔයා නොකියපු දෙයක් දාලා නැද්ද කියලා")].map((x) => <li key={x} className="flex items-start gap-2"><Check aria-hidden size={16} strokeWidth={2.5} className="mt-1 shrink-0 text-brand" />{x}</li>)}
            </ul>
          </section>
        )}
      </div>
      <div className="l-making mx-auto w-full max-md:max-w-[230px]" style={{ aspectRatio: ratio }} aria-hidden="true">
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route
          <img src={picture} alt="" className="size-full object-cover opacity-60" />
        ) : (
          <>
            {design ? <DesignPic k={design} className="scale-110 opacity-60 blur-[10px]" /> : null}
            {product ? (
              <span className="absolute inset-0 m-auto block aspect-square w-[58%] -rotate-2 self-center overflow-hidden rounded-lg border-[5px] border-white bg-white shadow-soft">
                {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
                <img src={product} alt="" className="size-full object-contain" />
              </span>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
