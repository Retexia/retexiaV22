"use client";

import { Button, Card } from "@retexia/ui";
import { Check, ThumbsDown, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useT } from "../lang";
import { Pic } from "./bits";

export type Learned = { loved: number; not: number; better: string[]; colours: string[]; shown: { id: string; v: 1 | -1; name: string; version: string }[] };

/** What the 👍 and 👎 taught Lami, in the owner's words. Only things that really change the next design. */
export function TasteCard({ taste }: { taste: Learned }) {
  const t = useT(), any = taste.loved + taste.not > 0;
  const say: Record<string, string> = {
    busy: t("Fewer things in the picture", "පින්තූරේ දේවල් අඩුවෙන්"), fake: t("Real looking pictures", "ඇත්ත වගේ පේන පින්තූර"),
    product: t("Your product stays exactly the same", "ඔයාගේ බඩුව හරියටම එහෙමම"), words: t("Simple words, easy to spell", "හැමෝම දන්න ලේසි වචන"),
  };
  return (
    <Card as="section" id="taste" className="grid scroll-mt-20 gap-5 !p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="type-h3 text-ink">{t("Your taste in designs", "ඔයා ආස ඩිසයින්")}</h2><p className="mt-0.5 type-small text-ink-muted">{any ? t("I use this for every new design. Posts still look different each time.", "හැම අලුත් ඩිසයින් එකකටම මම මේක බලනවා. ඒත් හැම පෝස්ට් එකක්ම වෙනස්.") : t("Tap 👍 or 👎 under a design. That's how I learn what you like.", "ඩිසයින් එකක් යට 👍 හරි 👎 හරි ඔබන්න. එහෙම තමයි ඔයා ආස දේ මම ඉගෙන ගන්නේ.")}</p></div>
        {any ? <p className="flex items-center gap-4 type-h3 tabular-nums text-ink"><span className="inline-flex items-center gap-1.5"><ThumbsUp aria-label={t("Loved", "ආසයි")} size={18} className="text-brand" />{taste.loved}</span><span className="inline-flex items-center gap-1.5"><ThumbsDown aria-label={t("Not for you", "ආස නෑ")} size={18} className="text-ink-muted" />{taste.not}</span></p> : <Button size="sm" variant="secondary" href="/posts">{t("See my designs", "මගේ ඩිසයින් බලන්න")}</Button>}
      </div>
      {taste.shown.length ? (
        <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">{taste.shown.map((p) => (
          <li key={p.id} className="relative w-24 shrink-0 sm:w-28"><Link href={`/posts/${p.id}`} className="block rounded-md focus-visible:focus-ring"><Pic src={`/media/post/${p.id}?w=400&v=${p.version}`} alt={p.name} ratio="4/5" className="w-full rounded-md" /><span className={`absolute right-1.5 bottom-1.5 grid size-8 place-items-center rounded-full ${p.v > 0 ? "bg-brand text-on-brand" : "bg-ink text-surface"}`}>{p.v > 0 ? <ThumbsUp aria-label={t("Loved", "ආසයි")} size={15} /> : <ThumbsDown aria-label={t("Not for you", "ආස නෑ")} size={15} />}</span></Link></li>
        ))}</ul>
      ) : null}
      {taste.better.length || taste.colours.length ? (
        <div className="grid gap-2"><p className="type-label text-ink">{t("What I do differently now", "දැන් මම වෙනස් විදිහට කරන දේවල්")}</p>
          <ul className="flex flex-wrap gap-2">
            {taste.better.map((k) => <li key={k} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-success-soft px-3 type-small text-ink"><Check aria-hidden size={14} strokeWidth={3} className="text-success" />{say[k]}</li>)}
            {taste.colours.length ? <li className="inline-flex min-h-9 items-center gap-2 rounded-full bg-success-soft px-3 type-small text-ink"><Check aria-hidden size={14} strokeWidth={3} className="text-success" />{t("Not these main colours", "මේ පාට ලොකුවට දාන්නේ නෑ")}{taste.colours.map((c) => <span key={c} title={c} className="size-4 rounded-full border border-line-strong" style={{ background: c }} />)}</li> : null}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}
