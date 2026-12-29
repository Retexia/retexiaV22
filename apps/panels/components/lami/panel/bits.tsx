"use client";

import { cn, Field as BaseField } from "@retexia/ui";
import { Flame } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import type { Done } from "@/lib/lami/act";
import type { Channel } from "@/lib/lami/brain/types";
import { problemText } from "@/lib/lami/text";
import { CHANNEL } from "@/lib/lami/words";
import { useT, useText } from "../lang";

/** Runs one action: one at a time, a friendly message, and fresh numbers after it. */
export function useAct() {
  const t = useText();
  const router = useRouter();
  const lock = useRef(false);
  const [busy, setBusy] = useState("");
  const act = async <R extends object>(key: string, work: () => Promise<Done<R>>, good?: string, after?: (r: R) => void): Promise<boolean> => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(key);
    try {
      const r = await work();
      if (!r.ok) {
        toast.error(problemText(t, r.problem));
        return false;
      }
      if (good) toast.success(good);
      after?.(r);
      return true;
    } catch {
      toast.error(t.common.offline);
      return false;
    } finally {
      lock.current = false;
      setBusy("");
      router.refresh();
    }
  };
  return { act, busy };
}

/** Looks again every few seconds while the page is open and in front. */
export function KeepFresh({ seconds = 10 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) router.refresh(); }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}

const COLOR: Record<Channel, string> = { facebook: "#0a66e8", instagram: "#b72a86", whatsapp: "#13833f" };
/** A small mark for where the customer writes from. Simple shapes of our own, always with the name for screen readers. */
export function ChannelMark({ kind, size = 18, className }: { kind: Channel; size?: number; className?: string }) {
  return (
    <span className={cn("inline-grid shrink-0 place-items-center rounded-full text-white", className)} style={{ width: size, height: size, background: COLOR[kind] }}>
      <svg viewBox="0 0 24 24" width={size * 0.64} height={size * 0.64} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {kind === "facebook" ? <path d="M5 15.5 10 10l4 3.5L19 8.5" /> : kind === "instagram" ? <><rect x="4" y="4" width="16" height="16" rx="5" /><circle cx="12" cy="12" r="3.4" /></> : <path d="M8.2 7.2c-1.2 3.6 5 9.8 8.6 8.6l.6-2.4-2.6-1.2-1.2 1.2c-1.2-.6-2.4-1.8-3-3l1.2-1.2L10.600 6.600Z" />}
      </svg>
      <span className="sr-only">{CHANNEL[kind]}</span>
    </span>
  );
}

const HUES = [212, 262, 330, 24, 160, 190, 44];
export function Face2({ name, channel, size = 40 }: { name: string; channel?: Channel; size?: number }) {
  const hue = HUES[[...name].reduce((n, c) => n + c.codePointAt(0)!, 0) % HUES.length]!;
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }} aria-hidden={!channel}>
      <span className="grid size-full place-items-center rounded-full font-medium text-white" style={{ background: `oklch(0.52 0.13 ${hue})`, fontSize: size * 0.4 }} aria-hidden>{([...(name.trim() || "?")][0] ?? "?").toUpperCase()}</span>
      {channel ? <ChannelMark kind={channel} size={Math.round(size * 0.44)} className="absolute -right-0.5 -bottom-0.5 ring-2 ring-surface-raised" /> : null}
    </span>
  );
}

/** The shared field, without the English word "optional" next to every label. */
export const Field = (p: ComponentProps<typeof BaseField>) => <BaseField optionalLabel="" {...p} />;

/** How close this customer is to buying, as Lami sees it. */
export function Heat({ value }: { value: number }) {
  const t = useT();
  if (value < 40) return null;
  const hot = value >= 70;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 type-caption", hot ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning")}>
      <Flame aria-hidden size={12} strokeWidth={2} />{hot ? t("Ready to buy", "ගන්න සූදානම්") : t("Interested", "කැමතියි")}
    </span>
  );
}

/** Three modes, one choice: off / suggest / by himself. */
export function Modes({ value, onChange, options, label, disabled }: { value: string; onChange: (v: string) => void; options: { value: string; label: ReactNode }[]; label: string; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-grid w-full auto-cols-fr grid-flow-col gap-1 rounded-full bg-surface-sunk p-1", options.length > 3 && "max-[380px]:grid-flow-row max-[380px]:grid-cols-2 max-[380px]:rounded-xl")}>
      {options.map((o) => (
        <button
          key={o.value} type="button" role="radio" aria-checked={value === o.value} disabled={disabled} onClick={() => { if (value !== o.value) onChange(o.value); }}
          className={cn("min-h-9 rounded-full px-2 py-1 text-center type-label leading-tight transition-hover focus-visible:focus-ring", value === o.value ? "bg-surface-raised text-brand shadow-soft" : "text-ink-muted hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Pic({ src, alt = "", className, ratio, contain }: { src: string; alt?: string; className?: string; ratio?: string; contain?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route
  return <img src={src} alt={alt} loading="lazy" className={cn("bg-surface-sunk", contain ? "object-contain" : "object-cover object-top", className)} style={ratio ? { aspectRatio: ratio } : undefined} />;
}
