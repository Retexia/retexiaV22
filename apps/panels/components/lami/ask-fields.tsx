"use client";

import { ASKS, type Answers, type AskKey } from "@/lib/lami/business";
import { useT } from "./lang";

/** The questions about the business. Every one can stay empty: Lami only writes what is here. */
export function AskFields({ keys, value, onChange }: { keys: readonly AskKey[]; value: Answers; onChange: (k: AskKey, v: string) => void }) {
  const t = useT();
  return (
    <>
      {keys.map((k) => {
        const a = ASKS[k], long = "long" in a, common = { className: "l-input", value: value[k] ?? "", placeholder: t(a.hint.en, a.hint.si), name: k };
        return (
          <label key={k} className={long ? "l-field md:col-span-2" : "l-field"}>
            <span>{t(a.en, a.si)}</span>
            {long ? <textarea {...common} rows={3} maxLength={600} onChange={(e) => onChange(k, e.target.value)} /> : <input {...common} maxLength={200} onChange={(e) => onChange(k, e.target.value)} />}
          </label>
        );
      })}
    </>
  );
}
