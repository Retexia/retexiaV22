"use client";

import { Button, Card, cn, Input, Textarea } from "@retexia/ui";
import { Check, PartyPopper, Plus, Tag, WandSparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { makePost } from "@/app/lami/actions";
import { ANY_LOOK, asksFor, designOf, designsFor, houseLook, lookFor, type Answers, type Kind } from "@/lib/lami/business";
import { LANGUAGES, MOODS, ratioOf, SIZES, STYLES } from "@/lib/lami/options";
import { fill, problemText } from "@/lib/lami/text";
import { AskFields } from "./ask-fields";
import { DesignPic } from "./designs";
import { Face } from "./face";
import { useT, useText } from "./lang";
import { Field, Modes } from "./panel/bits";
import { ProductForm } from "./product-form";
import { StyleArt } from "./style-art";

type Item = { id: string; name: string; price: string };

const Num = ({ n }: { n: number }) => <span aria-hidden className="mr-2.5 inline-grid size-6 place-items-center rounded-full bg-brand align-[2px] text-[13px] leading-none font-semibold text-on-brand">{n}</span>;

/** The studio: choose a product, say an idea, choose the look. One press makes one picture, never two. */
export function NewPost({ items, first, design: design0, size: size0, shop, profile, left, samples, offer, day }: { items: Item[]; first: string; design: string; size: string; shop: { style: string; language: string }; profile: { kind: Kind; answers: Answers; designs: string[] } | null; left: number; samples: string[]; offer: string; day: { en: string; si: string } | null }) {
  const tx = useText(), t = useT(), router = useRouter();
  const [v, setV] = useState({ product: first, wish: "", size: size0, style: design0 || houseLook(shop.style, profile?.designs ?? [], shop.language), mood: MOODS[0].value as string, language: design0 ? "Sinhala" : shop.language, headline: "", buyers: "" });
  const [adding, setAdding] = useState(items.length === 0), [problem, setProblem] = useState(""), [busy, begin] = useTransition();
  const [told, setTold] = useState<Answers>(profile?.answers ?? {}), [all, setAll] = useState(false), [plain, setPlain] = useState(false);
  const click = useRef(""), sent = useRef(false);
  const set = (k: keyof typeof v, value: string) => { setV((x) => ({ ...x, [k]: value })); setProblem(""); };
  const item = items.find((p) => p.id === v.product), look = STYLES.find((s) => s.value === v.style) ?? STYLES[0], picked = designOf(v.style), auto = v.language === "Sinhala" && v.style === ANY_LOOK, name = picked ? t(picked.en, picked.si) : tx.style[look.key];
  // The detailed designs are Sinhala for now: an English post goes back to a simple look, and the other way round.
  const mine = profile?.designs ?? [], kind = profile?.kind ?? "other", design = picked, asks = design || auto ? asksFor(v.style, kind) : [], sinhala = v.language === "Sinhala";
  const speak = (language: string) => { setV((x) => ({ ...x, language, style: language === "Sinhala" ? houseLook(x.style, mine, language) : lookFor(x.style, language) })); setProblem(""); };
  const ordered = [...designsFor(kind)].sort((a, b) => Number(mine.includes(b.value)) - Number(mine.includes(a.value))), top = ordered.slice(0, 4), now = ordered.find((d) => d.value === v.style), shown = all ? ordered : now && !top.includes(now) ? [now, ...top.slice(0, 3)] : top;
  const ideas = [
    { say: t("Something really funny", "හොඳටම හිනා යන එකක්"), wish: t("Make it really funny, a true small moment from Sri Lankan life.", "හොඳටම හිනා යන එකක්. ලංකාවේ ගෙවල් වල වෙන ඇත්ත පොඩි දෙයක්.") },
    { say: t("Problem and answer", "ප්‍රශ්නය සහ විසඳුම"), wish: t("Show the annoying old way, and how this makes it easy.", "පරණ කරදර විදිහයි, මේකෙන් ලේසි වෙන විදිහයි පෙන්නන්න.") },
    { say: t("A gift idea", "තෑගි අදහසක්"), wish: t("Show it as a lovely gift for somebody in the family.", "පවුලේ කෙනෙක්ට දෙන ලස්සන තෑග්ගක් විදිහට පෙන්නන්න.") },
    { say: t("Ask people a question", "ප්‍රශ්නයක් අහන්න"), wish: t("Ask a playful question people want to answer in the comments.", "කමෙන්ට් වල උත්තර දෙන්න හිතෙන විහිළු ප්‍රශ්නයක් අහන්න.") },
    ...(day ? [{ say: t(`For ${day.en}`, `${day.si} වෙනුවෙන්`), wish: t(`Make it fit ${day.en}.`, `${day.si} එකට ගැලපෙන්න හදන්න.`), icon: <PartyPopper aria-hidden size={14} /> }] : []),
    ...(offer ? [{ say: t("My running offer", "දුවන ඕෆර් එක"), wish: t(`Show this offer: ${offer}`, `මේ ඕෆර් එක පෙන්නන්න: ${offer}`).slice(0, 300), icon: <Tag aria-hidden size={14} /> }] : []),
  ];
  const submit = () => {
    if (sent.current) return;
    if (!v.product) return setProblem(tx.problem.no_product);
    click.current ||= crypto.randomUUID();
    sent.current = true;
    setProblem("");
    begin(async () => {
      try {
        const { product, ...rest } = v, r = await makePost({ click: click.current, product_id: product, ...rest, ...(design || auto ? { details: Object.fromEntries(asks.map((k) => [k, told[k] ?? ""])) } : {}) });
        if (r.ok) return router.push(`/posts/${r.post}`);
        setProblem(problemText(tx, r.problem));
        click.current = ""; // refused, nothing was made: the next press is a new order
      } catch { setProblem(tx.common.offline); } // unknown: keep the same id, so a second press can't make a second picture
      sent.current = false;
    });
  };
  const button = <Button size="lg" loading={busy} disabled={left === 0} icon={<WandSparkles aria-hidden size={18} />} className="w-full" onClick={submit}>{busy ? tx.make.sending : tx.make.button}</Button>;
  const art = (value: string, key: (typeof STYLES)[number]["key"]) => samples.includes(value) ? (
    // eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route
    <img src={`/media/sample/${key}?w=400`} alt="" loading="lazy" className="size-full object-cover object-top" />
  ) : <StyleArt style={key} />;

  return (
    <div className="grid gap-6">
      <header className="grid gap-1"><h1 className="type-h1 text-ink">{tx.make.say}</h1><p className="type-body text-ink-muted">{t("Choose a product. Everything else is optional.", "බඩුවක් තෝරන්න. ඉතුරු ඔක්කොම ඕන නම් විතරයි.")}</p></header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-6">
          <fieldset><legend className="mb-3 type-h3 text-ink"><Num n={1} />{tx.make.pick}</legend>
            <div className="l-row">
              {items.map((p) => (
                <label key={p.id} className="l-pick">
                  <input className="l-hide" type="radio" name="product" checked={v.product === p.id} onChange={() => { set("product", p.id); setAdding(false); }} />
                  <span className="l-pic !rounded-[10px] !bg-surface-raised" style={{ aspectRatio: "1" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
                    <img src={`/media/product/${p.id}?w=400`} alt="" loading="lazy" style={{ objectFit: "contain" }} />
                  </span>
                  <span className="l-tick"><Check size={20} strokeWidth={3} aria-hidden /></span>
                  <span className="mt-2 line-clamp-2 block px-2 type-label text-ink">{p.name}</span>
                  {p.price ? <span className="block px-2 type-small text-ink-muted">{fill(tx.product.rs, { n: p.price })}</span> : null}
                </label>
              ))}
              <button type="button" className="l-pick grid min-h-[150px] content-center justify-items-center gap-2 !bg-brand-soft type-label text-brand" aria-expanded={adding} onClick={() => setAdding((x) => !x)}><Plus size={28} aria-hidden />{tx.product.add}</button>
            </div>
          </fieldset>
          {adding ? <Card className="!p-5"><ProductForm onDone={(id) => { set("product", id); setAdding(false); router.refresh(); }} /></Card> : null}
          <fieldset><legend className="mb-1 type-h3 text-ink"><Num n={2} />{t("Choose the look", "පෙනුම තෝරන්න")}</legend>
            <div className="mb-3 grid items-center gap-x-6 gap-y-2.5 sm:grid-cols-[minmax(0,1fr)_240px]">
            <p className="type-small text-ink-muted">{!sinhala ? t("These are for Sinhala posts for now. English comes next.", "මේවා දැනට සිංහල පෝස්ට් වලට විතරයි. ඊළඟට ඉංග්‍රීසි.") : t("I can invent a new look, or start from a design you like.", "මට අලුත් පෙනුමක් හිතන්න පුළුවන්. නැත්නම් ඔයා කැමති ඩිසයින් එකකින් පටන් ගන්න.")}</p>
            <Modes label={tx.make.language} value={v.language} onChange={speak} options={LANGUAGES.map((l) => ({ value: l, label: tx.lang[l] }))} />
            </div>
            {sinhala ? (
              <label className="l-pick mb-4 !p-3">
                <input className="l-hide" type="radio" name="style" checked={auto} onChange={() => set("style", ANY_LOOK)} aria-label={tx.style.choose} />
                <span className="grid items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
                  <span className="flex justify-center ps-6" aria-hidden>{ordered.slice(0, 4).map((d, n) => <span key={d.value} className={cn("-ms-6 block w-[76px] overflow-hidden rounded-md border-2 border-surface-raised bg-surface-raised shadow-soft", ["-rotate-6", "-rotate-2", "rotate-2", "rotate-6"][n])} style={{ aspectRatio: "4 / 5" }}><DesignPic k={d.key} /></span>)}</span>
                  <span className="grid gap-1 pe-10 text-start"><b className="type-h3 text-ink">{tx.style.choose}</b><span className="type-small text-ink-muted">{t("I think of a new idea, place and lettering for every post, and never repeat your last ones.", "හැම පෝස්ට් එකකටම අලුත් අදහසක්, තැනක් සහ අකුරු විදිහක් මම හිතනවා. කලින් ඒවා ආයෙත් එන්නේ නෑ.")}</span></span>
                </span>
                <span className="l-tick"><Check size={20} strokeWidth={3} aria-hidden /></span>
              </label>
            ) : null}
            {sinhala ? <p className="mb-2.5 type-label text-ink">{t("Or start from a design you like", "නැත්නම් ඔයා කැමති ඩිසයින් එකකින් පටන් ගන්න")}</p> : null}
            <div className={cn("grid grid-cols-2 gap-3", all ? "sm:grid-cols-3 xl:grid-cols-4" : "sm:grid-cols-4", !sinhala && "opacity-50")}>
              {shown.map((d) => (
                <label key={d.value} className="l-pick !p-1.5">
                  <input className="l-hide" type="radio" name="style" disabled={!sinhala} checked={v.style === d.value} onChange={() => set("style", d.value)} aria-label={t(d.en, d.si)} />
                  <span className="l-pic !rounded-[8px]" style={{ aspectRatio: "4 / 5" }}><DesignPic k={d.key} /></span>
                  <span className="l-tick"><Check size={18} strokeWidth={3} aria-hidden /></span>
                  <span className="mt-1.5 block px-1 type-label leading-snug text-ink">{t(d.en, d.si)}</span>
                  <span className="block px-1 type-small text-ink-muted">{mine.includes(d.value) ? t("Your pick", "ඔයා තේරූ එක") : t(d.good.en, d.good.si)}</span>
                </label>
              ))}
            </div>
            {shown.length < ordered.length ? <button type="button" className="l-link" onClick={() => setAll(true)}>{t("Show all 9 designs", "ඩිසයින් 9ම පෙන්නන්න")}</button> : null}
          </fieldset>
          {(design || auto) && asks.length ? (
            <Card as="section" className="grid gap-4 !p-5 md:grid-cols-2" aria-label={t("Details on this post", "මේ පෝස්ට් එකේ විස්තර")}>
              <div className="md:col-span-2"><h2 className="type-h3 text-ink">{t("Details on this post", "මේ පෝස්ට් එකේ විස්තර")}</h2><p className="mt-1 type-small text-ink-muted">{t("Check the dates and prices. Empty ones are left out.", "දවස් සහ මිල හරිද බලන්න. හිස් ඒවා දාන්නේ නෑ.")}</p></div>
              <AskFields keys={asks} value={told} onChange={(k, x) => setTold((a) => ({ ...a, [k]: x }))} />
            </Card>
          ) : null}
          {profile ? null : <Link href="/welcome?step=2" className="rounded-md bg-brand-soft px-4 py-3 type-label text-brand transition-hover hover:underline focus-visible:focus-ring">{t("Tell me about your business first, and these designs get your real details.", "මුලින්ම ඔයාගේ ව්‍යාපාරය ගැන කියන්න. එතකොට මේ ඩිසයින් වලට ඔයාගේ ඇත්ත විස්තර එනවා.")}</Link>}
          {sinhala && (picked || auto) && !plain ? <button type="button" aria-expanded={false} className="l-link w-fit" onClick={() => setPlain(true)}>{t("Or use a simple look", "නැත්නම් සරල පෙනුමක් ගන්න")}</button> : (
          <fieldset><legend className="mb-3 type-h3 text-ink">{t("Simple looks", "සරල පෙනුම්")}</legend>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 xl:grid-cols-8">
              {STYLES.filter((s) => !sinhala || s.value !== ANY_LOOK).map((s) => (
                <label key={s.value} className="l-pick !p-1.5">
                  <input className="l-hide" type="radio" name="style" checked={v.style === s.value} onChange={() => set("style", s.value)} />
                  <span className="l-pic !rounded-[8px]" style={{ aspectRatio: "4 / 5" }}>{art(s.value, s.key)}</span>
                  <span className="l-tick"><Check size={18} strokeWidth={3} aria-hidden /></span>
                  <span className="mt-1.5 block px-1 type-small leading-snug text-ink">{tx.style[s.key]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          )}
          <section aria-label={tx.make.wishSay}><h2 className="mb-3 type-h3 text-ink"><Num n={3} />{tx.make.wishSay}</h2><Card className="grid gap-4 !p-5">
            <Field label={tx.make.wish} hint={tx.make.wishOptional}><Textarea rows={3} maxLength={300} value={v.wish} onChange={(e) => set("wish", e.target.value)} aria-label={tx.make.wish} placeholder={tx.make.wishHint} /></Field>
            <div className="flex flex-wrap gap-2">{ideas.map((x) => <button key={x.say} type="button" aria-pressed={v.wish === x.wish} onClick={() => set("wish", v.wish === x.wish ? "" : x.wish)} className={cn("inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 type-small transition-hover focus-visible:focus-ring", v.wish === x.wish ? "border-brand bg-brand-soft text-brand" : "border-line text-ink hover:border-brand")}>{"icon" in x ? x.icon : null}{x.say}</button>)}</div>
          </Card></section>
          <Card as="section" className="grid gap-5 !p-5 md:grid-cols-2">
            <div className="grid content-start gap-2"><p className="type-label text-ink">{tx.make.size}</p><Modes label={tx.make.size} value={v.size} onChange={(x) => set("size", x)} options={SIZES.map((s) => ({ value: s.value, label: tx.size[s.key] }))} /></div>
            <div className="grid content-start gap-2"><p className="type-label text-ink">{tx.make.mood}</p><Modes label={tx.make.mood} value={v.mood} onChange={(x) => set("mood", x)} options={MOODS.map((m) => ({ value: m.value, label: tx.mood[m.key] }))} /></div>
            <Field label={tx.make.headline}><Input value={v.headline} maxLength={80} onChange={(e) => set("headline", e.target.value)} placeholder={tx.make.headlineHint} /></Field>
            <Field label={tx.make.buyers}><Input value={v.buyers} maxLength={80} onChange={(e) => set("buyers", e.target.value)} placeholder={tx.make.buyersHint} /></Field>
          </Card>
        </div>
        <div className="grid gap-4 lg:sticky lg:top-20">
          <Card as="section" className="hidden gap-4 !p-5 lg:grid" aria-label={t("Your order", "ඔයාගේ ඇණවුම")}>
            <div className="relative mx-auto w-full max-w-[262px]"><div className="overflow-hidden rounded-lg bg-surface-sunk shadow-soft transition-all duration-300" style={{ aspectRatio: ratioOf(v.size) }}>{design ? <DesignPic k={design.key} /> : auto ? <span className="grid size-full grid-cols-2 grid-rows-2 gap-1" aria-hidden>{ordered.slice(0, 4).map((d) => <span key={d.value} className="min-h-0 overflow-hidden"><DesignPic k={d.key} /></span>)}</span> : art(look.value, look.key)}</div>
              {item ? <span className="absolute -right-5 -bottom-3 block w-24 rotate-3 overflow-hidden rounded-md border-4 border-surface-raised bg-surface-raised shadow-soft">
                {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
                <img src={`/media/product/${item.id}?w=400`} alt="" className="aspect-square w-full object-contain" /></span> : null}
            </div>
            <div className="flex items-start gap-3 pt-2"><Face size={36} mood={item ? "happy" : "hi"} /><p className="type-body text-ink">{item ? t(`${item.name}, ${name.toLowerCase()}, in ${v.language}. I'll do the rest!`, `${item.name}, ${name}, ${tx.lang[v.language as "Sinhala"]}. ඉතුරු ටික මම කරන්නම්!`) : t("Which product shall we show?", "මොන බඩුවද පෙන්නන්නේ?")}</p></div>
            <p className="type-small text-ink-muted">{auto ? t("These are only examples. Yours will look different from your last posts.", "මේවා උදාහරණ විතරයි. ඔයාගේ එක කලින් පෝස්ට් වලට වඩා වෙනස් වෙයි.") : t("The picture above only shows the style.", "උඩ පින්තූරෙන් පෙන්නන්නේ පෙනුම විතරයි.")}</p>
          </Card>
          {problem ? <p className="rounded-md bg-danger-soft p-4 type-body text-ink" role="alert">{problem}</p> : null}
          <div className="l-dock">{button}</div>
          <p className="text-center type-small text-ink-muted">{left === 0 ? tx.problem.limit_post : `${fill(tx.make.leftOne, { n: left })} · ${tx.wait.usual}`}</p>
        </div>
      </div>
    </div>
  );
}
