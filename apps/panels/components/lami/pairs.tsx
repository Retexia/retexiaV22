"use client";

import { Card, cn } from "@retexia/ui";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { designOf, type DesignKey, type Pair } from "@/lib/lami/business";
import { DesignPic } from "./designs";
import { useT } from "./lang";

/** A sample design with the shop's own product photo pinned on it. It shows what will be mixed, never a finished post. */
export function Mix({ design, product, className }: { design: DesignKey; product?: string | null; className?: string }) {
  return (
    <span className={cn("relative block", className)}>
      <span className="block overflow-hidden rounded-md bg-surface-sunk" style={{ aspectRatio: "4 / 5" }}><DesignPic k={design} /></span>
      {product ? (
        <span className="absolute right-2 bottom-2 block w-[42%] rotate-3 overflow-hidden rounded-md border-[3px] border-white bg-white shadow-soft">
          {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
          <img src={`/media/product/${product}?w=400`} alt="" loading="lazy" className="block aspect-square w-full object-contain" />
        </span>
      ) : null}
    </span>
  );
}

const link = (p: Pair) => `/new?product=${p.product}&design=${designOf(p.design)!.key}`;

/** Home: a product and a design that were never used together. One tap opens New post with both chosen. */
export function PairCards({ pairs, first }: { pairs: Pair[]; first: boolean }) {
  const t = useT();
  return (
    <section className="grid gap-3" aria-label={t("Ideas ready to make", "හදන්න ලෑස්ති අදහස්")}>
      <div className="grid gap-0.5">
        <h2 className="type-h3 text-ink">{first ? t("Make your first post", "ඔයාගේ පළවෙනි පෝස්ට් එක හදමු") : t("Ideas ready to make", "හදන්න ලෑස්ති අදහස්")}</h2>
        <p className="type-small text-ink-muted">{t("Your product, in a design that fits you. Tap one.", "ඔයාගේ බඩුව, ඔයාට ගැලපෙන ඩිසයින් එකක. එකක් ඔබන්න.")}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {pairs.map((p) => {
          const d = designOf(p.design)!;
          return (
            <Link key={p.product + p.design} href={link(p)} className="group rounded-lg focus-visible:focus-ring">
              <Card padded={false} className="grid h-full content-start gap-2.5 !p-2 transition-hover group-hover:border-line-strong">
                <Mix design={d.key} product={p.product} />
                <span className="grid gap-0.5 px-1.5 pb-1.5">
                  <span className="line-clamp-1 type-label text-ink">{p.name}</span>
                  <span className="type-small text-ink-muted">{t(d.en, d.si)}</span>
                  <span className="mt-1 inline-flex items-center gap-1 type-label text-brand">{t("Make this", "මේක හදන්න")}<ArrowRight aria-hidden size={14} /></span>
                </span>
              </Card>
            </Link>
          );
        })}
      </div>
      <p className="type-small text-ink-muted">{t("The big pictures are only samples of the design. Your post gets your own photo, words and price.", "ලොකු පින්තූර ඩිසයින් එකේ සාම්පල් විතරයි. ඔයාගේ පෝස්ට් එකට එන්නේ ඔයාගේ ෆොටෝ එක, වචන සහ මිල.")}</p>
    </section>
  );
}

/** Under a finished post: the same product again, in another design. */
export function OtherDesigns({ pairs }: { pairs: Pair[] }) {
  const t = useT();
  return (
    <Card as="section" className="grid gap-3 !p-5" aria-label={t("Another design", "තව ඩිසයින් එකක්")}>
      <div><h2 className="type-h3 text-ink">{t("Same product, another design", "මේ බඩුවම, තව ඩිසයින් එකකින්")}</h2><p className="mt-0.5 type-small text-ink-muted">{t("This one stays. It counts as a new post.", "මේක එහෙමම තියෙනවා. අලුත් පෝස්ට් එකක් විදිහට ගණන් වෙනවා.")}</p></div>
      <div className="grid grid-cols-3 gap-2.5">
        {pairs.map((p) => {
          const d = designOf(p.design)!;
          return (
            <Link key={p.design} href={link(p)} className="group grid content-start gap-1.5 rounded-md focus-visible:focus-ring">
              <span className="block overflow-hidden rounded-md border border-line transition-hover group-hover:border-brand" style={{ aspectRatio: "4 / 5" }}><DesignPic k={d.key} /></span>
              <span className="type-small leading-snug text-ink">{t(d.en, d.si)}</span>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}
