"use client";

import { Button, cn } from "@retexia/ui";
import { Check, RotateCcw, ThumbsDown, ThumbsUp } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ratePost } from "@/app/lami/actions";
import { DISLIKED, LIKED, type Vote } from "@/lib/lami/taste";
import { problemText } from "@/lib/lami/text";
import { useLang, useT, useText } from "./lang";

/** 👍 or 👎 under a design. Every tap is kept at once; a second tap takes it back. */
export function Rate({ post, vote, again }: { post: string; vote: Vote | null; again?: () => void }) {
  const t = useT(), tx = useText(), i = useLang() === "si" ? 1 : 0;
  const [now, setNow] = useState(vote);
  const saved = useRef(vote), want = useRef(vote), sending = useRef(false);
  // People tap fast. The newest answer wins, and one is sent at a time.
  const keep = async (next: Vote | null) => {
    setNow(next);
    want.current = next;
    if (sending.current) return;
    sending.current = true;
    while (want.current !== saved.current) {
      const x = want.current;
      const r = await ratePost({ post, v: x?.v ?? 0, why: x?.why ?? [] }).catch(() => null);
      if (!r?.ok) { toast.error(r ? problemText(tx, r.problem) : tx.common.offline); want.current = saved.current; setNow(saved.current); break; }
      saved.current = x;
    }
    sending.current = false;
  };
  const tap = (v: 1 | -1) => void keep(now?.v === v ? null : { v, why: [] });
  const reason = (k: string) => { if (now) void keep({ ...now, why: now.why.includes(k) ? now.why.filter((x) => x !== k) : [...now.why, k] }); };
  const thumb = (v: 1 | -1, label: string, Icon: typeof ThumbsUp) => {
    const on = now?.v === v;
    return (
      <button type="button" aria-pressed={on} onClick={() => tap(v)} className={cn("flex min-h-12 items-center justify-center gap-2 rounded-full border px-4 type-label transition-hover active:scale-[0.97] focus-visible:focus-ring",
        !on ? "border-line-strong bg-surface-raised text-ink hover:border-brand hover:text-brand" : v > 0 ? "border-brand bg-brand text-on-brand" : "border-ink bg-ink text-surface")}>
        <Icon aria-hidden size={18} fill={on ? "currentColor" : "none"} />{label}
      </button>
    );
  };
  return (
    <section aria-label={t("Your vote", "ඔයාගේ අදහස")} className="grid gap-3 rounded-lg border border-line bg-surface-raised p-4">
      <p className="type-label text-ink">{t("Do you like this design?", "මේ ඩිසයින් එකට ආසද?")}<span className="mt-0.5 block type-small font-normal text-ink-muted">{t("I learn your taste from every answer.", "හැම උත්තරෙන්ම මම ඔයාගේ රුචිය ඉගෙන ගන්නවා.")}</span></p>
      <div className="grid grid-cols-2 gap-2.5">{thumb(1, t("Love it", "ආසයි"), ThumbsUp)}{thumb(-1, t("Not for me", "ආස නෑ"), ThumbsDown)}</div>
      {now ? (
        <div className="grid gap-3">
          <p aria-live="polite" className="flex items-start gap-2 type-body text-ink"><Check aria-hidden size={18} strokeWidth={3} className="mt-1 shrink-0 text-success" />{now.v > 0 ? t("Thank you! What did you like most?", "ස්තූතියි! වැඩියෙන්ම හිතට ඇල්ලුවේ මොකක්ද?") : t("Thank you for telling me. What was wrong?", "ඇත්ත කිව්වට ස්තූතියි. මොකක්ද හරි නැත්තේ?")}</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(now.v > 0 ? LIKED : DISLIKED).map(([k, label]) => { const on = now.why.includes(k); return <button key={k} type="button" aria-pressed={on} onClick={() => reason(k)} className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 type-body transition-hover focus-visible:focus-ring", on ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-ink hover:border-brand")}>{on ? <Check aria-hidden size={14} strokeWidth={3} /> : null}{label[i]}</button>; })}
          </div>
          {now.v < 0 && again ? <Button variant="secondary" className="min-h-11 justify-self-start" icon={<RotateCcw aria-hidden size={15} />} onClick={again}>{t("Make a new design", "අලුත් ඩිසයින් එකක් හදන්න")}</Button> : null}
        </div>
      ) : null}
    </section>
  );
}
