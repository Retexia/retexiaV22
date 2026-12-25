"use client";

import { Check, ChevronDown, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { makePost } from "@/app/lami/actions";
import { LANGUAGES, MOODS, SIZES } from "@/lib/lami/options";
import { fill, problemText } from "@/lib/lami/text";
import { Say } from "./face";
import { Chips, StyleCards } from "./fields";
import { useText } from "./lang";
import { ProductForm } from "./product-form";

type Item = { id: string; name: string; price: string };
/** One id for one press. Pressing twice, or a retry on bad internet, sends the same id: the server makes one picture. */
const newClick = () => crypto.randomUUID();

export function NewPost({ items, first, size: size0, shop, left, samples }: { items: Item[]; first: string; size: string; shop: { style: string; language: string }; left: number; samples: string[] }) {
  const t = useText();
  const router = useRouter();
  const [product, setProduct] = useState(first);
  const [adding, setAdding] = useState(items.length === 0);
  const [more, setMore] = useState(false);
  const [size, setSize] = useState(size0);
  const [style, setStyle] = useState(shop.style);
  const [mood, setMood] = useState<string>(MOODS[0].value);
  const [language, setLanguage] = useState(shop.language);
  const [problem, setProblem] = useState("");
  const [busy, begin] = useTransition();
  const click = useRef("");
  const sent = useRef(false);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sent.current) return;
    if (!product) return setProblem(t.problem.no_product);
    const f = new FormData(e.currentTarget);
    click.current ||= newClick();
    sent.current = true;
    setProblem("");
    begin(async () => {
      try {
        const r = await makePost({ click: click.current, product_id: product, wish: f.get("wish") ?? "", size, style, mood, language, headline: f.get("headline") ?? "", buyers: f.get("buyers") ?? "" });
        if (r.ok) return router.push(`/posts/${r.post}`);
        setProblem(problemText(t, r.problem));
        click.current = ""; // refused, nothing was made: the next press is a new order
      } catch {
        setProblem(t.common.offline); // unknown: keep the same id, so a second press can't make a second picture
      }
      sent.current = false;
    });
  };

  return (
    <div className="grid gap-6">
      <Say title={t.make.say} />
      <section aria-label={t.make.pick}>
        <div className="l-row">
          {items.map((p) => (
            <label key={p.id} className="l-pick">
              <input className="l-hide" type="radio" name="product" checked={product === p.id} onChange={() => { setProduct(p.id); setAdding(false); setProblem(""); }} />
              <span className="l-pic !rounded-[18px] !bg-white" style={{ aspectRatio: "1" }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
                <img src={`/media/product/${p.id}?w=400`} alt="" loading="lazy" style={{ objectFit: "contain" }} />
              </span>
              <span className="l-tick"><Check size={20} strokeWidth={3} aria-hidden /></span>
              <span className="mt-2 line-clamp-2 block px-2 leading-snug font-semibold">{p.name}</span>
              {p.price ? <span className="l-note block px-2">{fill(t.product.rs, { n: p.price })}</span> : null}
            </label>
          ))}
          <button type="button" className="l-pick grid min-h-[150px] content-center justify-items-center gap-2 !bg-[var(--l-sky)] font-semibold" aria-expanded={adding} onClick={() => setAdding((v) => !v)}>
            <Plus size={30} color="var(--l-blue)" aria-hidden />{t.product.add}
          </button>
        </div>
      </section>
      {adding ? <div className="l-card"><ProductForm onDone={(id) => { setProduct(id); setAdding(false); router.refresh(); }} /></div> : null}
      <form onSubmit={submit} className="grid gap-5">
        <div className="l-card grid gap-5">
          <label className="l-field">
            <span className="l-h2 !mb-2 [font-family:var(--l-head)]">{t.make.wishSay}</span>
            <textarea className="l-input" name="wish" maxLength={300} aria-label={t.make.wish} placeholder={t.make.wishHint} />
            <small>{t.make.wishOptional}</small>
          </label>
          <button type="button" className="l-link w-fit gap-1" aria-expanded={more} onClick={() => setMore((v) => !v)}>
            {more ? t.common.less : t.common.more}<ChevronDown size={20} aria-hidden style={{ transform: more ? "rotate(180deg)" : undefined }} />
          </button>
          <div hidden={!more} className="grid gap-6 [&[hidden]]:hidden">
            <Chips name="size" label={t.make.size} value={size} onChange={setSize} options={SIZES.map((s) => ({ value: s.value as string, label: t.size[s.key] }))} />
            <StyleCards compact label={t.make.style} value={style} onChange={setStyle} samples={samples} />
            <Chips name="mood" label={t.make.mood} value={mood} onChange={setMood} options={MOODS.map((m) => ({ value: m.value as string, label: t.mood[m.key] }))} />
            <Chips name="language" label={t.make.language} value={language} onChange={setLanguage} options={LANGUAGES.map((l) => ({ value: l as string, label: t.lang[l] }))} />
            <label className="l-field"><span>{t.make.headline}</span><input className="l-input" name="headline" maxLength={80} placeholder={t.make.headlineHint} /></label>
            <label className="l-field"><span>{t.make.buyers}</span><input className="l-input" name="buyers" maxLength={80} placeholder={t.make.buyersHint} /></label>
          </div>
        </div>
        {problem ? <p className="l-problem" role="alert">{problem}</p> : null}
        <div className="l-dock">
          <button className="l-main" disabled={busy || left === 0}>{busy ? t.make.sending : t.make.button}</button>
        </div>
        <p className="l-note text-center lg:text-start">{left === 0 ? t.problem.limit_post : fill(t.make.leftOne, { n: left })}</p>
      </form>
    </div>
  );
}
