"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { hideProduct, saveSettings } from "@/app/lami/actions";
import type { Shop } from "@/lib/lami/db";
import { LANGUAGES } from "@/lib/lami/options";
import { fill, problemText } from "@/lib/lami/text";
import { Say } from "./face";
import { Chips, StyleCards } from "./fields";
import { useText } from "./lang";
import { LogoForm } from "./logo-form";
import { ProductForm } from "./product-form";

type Item = { id: string; name: string; price: string };
const pick = (s: Shop) => ({ name: s.name, about: s.about, phone: s.phone, post_language: s.post_language as string, ui_language: s.ui_language as string, style: s.style, rules: s.rules });

export function SettingsForm({ shop, items, samples, signOut }: { shop: Shop; items: Item[]; samples: string[]; signOut: string }) {
  const t = useText();
  const router = useRouter();
  const [saved, setSaved] = useState(pick(shop));
  const [v, setV] = useState(saved);
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState<"" | "saved" | "removed">("");
  const [adding, setAdding] = useState(false);
  const [busy, begin] = useTransition();
  const set = (k: keyof typeof v) => (value: string) => { setNote(""); setV((x) => ({ ...x, [k]: value })); };
  const changed = JSON.stringify(v) !== JSON.stringify(saved);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setProblem("");
    begin(async () => {
      try {
        const r = await saveSettings(v);
        if (!r.ok) return setProblem(problemText(t, r.problem));
        setSaved(v);
        setNote("saved");
        router.refresh();
      } catch {
        setProblem(t.common.offline);
      }
    });
  };

  return (
    <div className="grid gap-5">
      <Say title={t.settings.say} />
      <form id="lami-settings" onSubmit={save} className="grid gap-5">
        <section className="l-card grid gap-5">
          <h2 className="l-h2">{t.settings.shop}</h2>
          <div className="grid gap-5 md:grid-cols-2">
            <label className="l-field"><span>{t.setup.shopName}</span><input className="l-input" required maxLength={80} value={v.name} onChange={(e) => set("name")(e.target.value)} /></label>
            <label className="l-field"><span>{t.setup.phone}</span><input className="l-input" required minLength={6} maxLength={30} inputMode="tel" value={v.phone} onChange={(e) => set("phone")(e.target.value)} /></label>
          </div>
          <label className="l-field"><span>{t.setup.about}</span><input className="l-input" maxLength={300} value={v.about} onChange={(e) => set("about")(e.target.value)} placeholder={t.setup.aboutHint} /></label>
        </section>
        <section className="grid gap-3">
          <h2 className="l-h2">{t.settings.style}</h2>
          <StyleCards label={t.settings.style} value={v.style} onChange={set("style")} samples={samples} />
        </section>
        <section className="l-card grid gap-5">
          <label className="l-field"><span className="l-h2 [font-family:var(--l-head)]">{t.settings.rules}</span><textarea className="l-input" maxLength={500} value={v.rules} onChange={(e) => set("rules")(e.target.value)} placeholder={t.settings.rulesHint} /></label>
        </section>
        <section className="l-card grid gap-5">
          <h2 className="l-h2">{t.settings.languages}</h2>
          <Chips name="ui_language" label={t.settings.appLanguage} value={v.ui_language} onChange={set("ui_language")} options={[{ value: "si", label: "සිංහල" }, { value: "en", label: "English" }]} />
          <Chips name="post_language" label={t.settings.postLanguage} value={v.post_language} onChange={set("post_language")} options={LANGUAGES.map((l) => ({ value: l as string, label: t.lang[l] }))} />
        </section>
      </form>
      <section className="l-card grid gap-4"><h2 className="l-h2">{t.settings.logo}</h2><LogoForm has={Boolean(shop.logo_path)} version={shop.logo_path?.slice(-12) ?? ""} /></section>
      <section className="l-card grid gap-4">
        <h2 className="l-h2">{t.settings.products}</h2>
        {items.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {items.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-[16px] bg-[var(--l-mist)] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
                <img src={`/media/product/${p.id}?w=160`} alt="" loading="lazy" className="size-14 flex-none rounded-[12px] bg-white object-contain" />
                <span className="min-w-0 flex-1"><span className="line-clamp-2 leading-snug font-semibold">{p.name}</span>{p.price ? <span className="l-note">{fill(t.product.rs, { n: p.price })}</span> : null}</span>
                <button type="button" className="l-link px-3" disabled={busy} aria-label={`${t.product.remove}: ${p.name}`} onClick={() => begin(async () => { try { const r = await hideProduct(p.id); if (r.ok) setNote("removed"); else setProblem(problemText(t, r.problem)); } catch { setProblem(t.common.offline); } })}>{t.product.remove}</button>
              </li>
            ))}
          </ul>
        ) : <p className="l-note">{t.product.empty}</p>}
        {adding ? <ProductForm onDone={() => setAdding(false)} /> : <button type="button" className="l-soft w-fit" onClick={() => setAdding(true)}><Plus size={20} aria-hidden />{t.product.add}</button>}
      </section>
      <section className="l-card grid gap-2"><h2 className="l-h2">{t.settings.connect}</h2><p className="l-tag w-fit">{t.common.waitingMeta}</p><p className="text-[var(--l-soft)]">{t.settings.connectNote}</p></section>
      {problem ? <p className="l-problem" role="alert">{problem}</p> : null}
      <p role="status" className="text-center font-semibold empty:hidden lg:text-start">{note === "saved" ? t.common.saved : note ? t.product.removed : null}</p>
      {changed ? <div className="l-dock"><button form="lami-settings" className="l-main" disabled={busy}>{t.settings.save}</button></div> : null}
      <a href={signOut} className="l-link max-lg:mx-auto">{t.common.signOut}</a>
    </div>
  );
}
