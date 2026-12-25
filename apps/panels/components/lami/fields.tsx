"use client";

import { Check } from "lucide-react";
import { STYLES } from "@/lib/lami/options";
import { useText } from "./lang";
import { StyleArt } from "./style-art";

/** One choice out of a few, as round buttons. */
export function Chips<T extends string>({ name, label, options, value, onChange }: { name: string; label: string; options: { value: T; label: string }[]; value: string; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="l-chips">
        {options.map((o) => (
          <label key={o.value} className="l-chip">
            <input className="l-hide" type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The 8 looks. The picture is one of our own Lami posts, or a simple drawn card until there is one. */
export function StyleCards({ value, onChange, samples, label, compact }: { value: string; onChange: (v: string) => void; samples: string[]; label: string; compact?: boolean }) {
  const t = useText();
  return (
    <fieldset>
      <legend className={compact ? "mb-2 font-semibold" : "sr-only"}>{label}</legend>
      <div className={compact ? "l-row !grid-flow-col !auto-cols-[128px] !overflow-x-auto !grid-cols-none" : "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"}>
        {STYLES.map((s) => (
          <label key={s.value} className="l-pick">
            <input className="l-hide" type="radio" name="style" value={s.value} checked={value === s.value} onChange={() => onChange(s.value)} />
            <span className="l-pic !rounded-[18px]" style={{ aspectRatio: "4 / 5" }}>
              {samples.includes(s.value) ? (
                // eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route
                <img src={`/media/sample/${s.key}?w=400`} alt="" loading="lazy" style={{ objectPosition: "top" }} />
              ) : (
                <StyleArt style={s.key} />
              )}
            </span>
            <span className="l-tick"><Check size={20} strokeWidth={3} aria-hidden /></span>
            <span className="mt-2 block px-2 leading-snug font-semibold">{t.style[s.key]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
