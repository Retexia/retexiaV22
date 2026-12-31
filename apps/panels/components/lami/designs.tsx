"use client";

import { Dialog, cn } from "@retexia/ui";
import { Check, Maximize2, Star } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import { useState } from "react";
import { designsFor, type DesignKey } from "@/lib/lami/business";
import burst from "./designs/burst.webp";
import feast from "./designs/feast.webp";
import frame from "./designs/frame.webp";
import future from "./designs/future.webp";
import home from "./designs/home.webp";
import menu from "./designs/menu.webp";
import panel from "./designs/panel.webp";
import star from "./designs/star.webp";
import wave from "./designs/wave.webp";
import { useT } from "./lang";

/** Our own examples, drawn by the same recipes Lami uses. The shops in them are made up. */
const SAMPLE: Record<DesignKey, StaticImageData> = { feast, burst, menu, star, wave, panel, future, home, frame };

/** The files are already small, so no resizing on the way. */
export const DesignPic = ({ k, alt = "", className }: { k: DesignKey; alt?: string; className?: string }) => <Image src={SAMPLE[k]} alt={alt} unoptimized className={cn("size-full object-cover object-top", className)} />;

/** Pick one or two. The ones made for this kind of business come first. */
export function DesignPicker({ kind, value, onChange, disabled }: { kind: string; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const t = useT();
  const [big, setBig] = useState<ReturnType<typeof designsFor>[number] | null>(null), [full, setFull] = useState(false);
  const toggle = (d: string) => {
    if (value.includes(d)) { setFull(false); return onChange(value.filter((x) => x !== d)); }
    if (value.length >= 2) return setFull(true);
    setFull(false);
    onChange([...value, d]);
  };
  return (
    <fieldset disabled={disabled} className="grid gap-3">
      <legend className="sr-only">{t("Designs", "ඩිසයින්")}</legend>
      <p role="status" className={cn("rounded-md px-4 py-2.5 type-label", full ? "bg-warning-soft text-warning" : "bg-brand-soft text-brand")}>
        {full ? t("Two is the most. Tap one again to take it away.", "උපරිම දෙකයි. එකක් අයින් කරන්න ඒක ආයෙත් ඔබන්න.") : value.length === 0 ? t("Tap 1 or 2 designs", "ඩිසයින් 1ක් හරි 2ක් ඔබන්න") : value.length === 1 ? t("1 picked. You can pick one more.", "1ක් තේරුවා. තව එකක් තෝරන්න පුළුවන්.") : t("2 picked. I'll take turns between them.", "2ක් තේරුවා. මම මාරුවෙන් මාරුවට හදනවා.")}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {designsFor(kind).map((d) => {
          const n = value.indexOf(d.value), best = (d.fits as readonly string[]).includes(kind);
          return (
            <div key={d.value} className="relative">
              <label className="l-pick h-full">
                <input className="l-hide" type="checkbox" name="design" value={d.value} checked={n >= 0} onChange={() => toggle(d.value)} aria-label={t(d.en, d.si)} />
                <span className="l-pic !rounded-[10px]" style={{ aspectRatio: "4 / 5" }}><DesignPic k={d.key} /></span>
                <span className="l-tick">{n >= 0 ? <b className="text-[15px]">{n + 1}</b> : <Check size={20} strokeWidth={3} aria-hidden />}</span>
                <span className="mt-2 block px-2 leading-snug font-semibold">{t(d.en, d.si)}</span>
                <span className="block px-2 type-small text-ink-muted">{t(d.good.en, d.good.si)}</span>
                {best ? <span className="mx-2 mt-1.5 inline-flex items-center gap-1 rounded-sm bg-brand-soft px-1.5 py-0.5 type-caption text-brand"><Star aria-hidden size={12} />{t("Fits you", "ඔයාට හරි")}</span> : null}
              </label>
              <button type="button" onClick={() => setBig(d)} aria-label={t(`See ${d.en} bigger`, `${d.si} ලොකුවට බලන්න`)} className="absolute top-3 left-3 grid size-11 place-items-center rounded-full bg-black/55 text-white transition-hover hover:bg-black/75 focus-visible:focus-ring"><Maximize2 aria-hidden size={18} /></button>
            </div>
          );
        })}
      </div>
      <p className="l-note">{t("These are examples I drew. The shops, people and prices in them are made up. Yours will use only your real details.", "මේවා මම ඇඳපු උදාහරණ. මේවයේ ඉන්න අය, කඩ සහ මිල ඇත්ත නෙමෙයි. ඔයාගේ පෝස්ට් වල යන්නේ ඔයාගේ ඇත්ත විස්තර විතරයි.")}</p>
      {big ? (
        <Dialog open onOpenChange={(o) => { if (!o) setBig(null); }} title={t(big.en, big.si)} closeLabel={t("Close", "වහන්න")}>
          <div className="overflow-hidden rounded-lg"><Image src={SAMPLE[big.key]} alt={t(`Example of ${big.en}`, `${big.si} උදාහරණයක්`)} unoptimized className="h-auto w-full" /></div>
        </Dialog>
      ) : null}
    </fieldset>
  );
}
