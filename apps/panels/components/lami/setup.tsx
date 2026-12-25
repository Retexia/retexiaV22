"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { finishSetup, saveShop } from "@/app/lami/actions";
import type { Shop } from "@/lib/lami/db";
import { LANGUAGES } from "@/lib/lami/options";
import { fill, problemText } from "@/lib/lami/text";
import { Say } from "./face";
import { Chips, StyleCards } from "./fields";
import { useText } from "./lang";
import { LogoForm } from "./logo-form";
import { ProductForm } from "./product-form";

type Item = { id: string; name: string; price: string };

export function Setup({ step, shop, items, samples }: { step: number; shop: Shop | null; items: Item[]; samples: string[] }) {
  const t = useText();
  const router = useRouter();
  const go = (n: number) => router.push(`/welcome?step=${n}`);
  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-3" aria-label={fill(t.setup.step, { n: step })} role="img">
        {[1, 2, 3, 4].map((n) => <span key={n} className="h-2 flex-1 rounded-full" style={{ background: n <= step ? "var(--l-blue)" : "var(--l-sky)" }} />)}
      </div>
      {step === 1 ? <ShopStep shop={shop} next={() => go(2)} /> : null}
      {step === 2 ? (
        <>
          <Say title={t.setup.logoSay}>{t.setup.logoSub}</Say>
          <div className="l-card"><LogoForm has={Boolean(shop?.logo_path)} version={shop?.logo_path?.slice(-12) ?? ""} /></div>
          <button type="button" className="l-main" onClick={() => go(3)}>{shop?.logo_path ? t.common.next : t.common.skip}</button>
        </>
      ) : null}
      {step === 3 ? (
        <>
          <Say title={t.setup.productSay}>{t.setup.productSub}</Say>
          <div className="l-card"><ProductForm onDone={() => go(4)} /></div>
        </>
      ) : null}
      {step === 4 ? <StyleStep first={shop?.style ?? "Let Lami choose"} samples={samples} /> : null}
      {step > 1 ? <Link href={`/welcome?step=${step - 1}`} className="l-link mx-auto">{t.common.back}</Link> : null}
      {step === 4 && items.length ? <p className="l-note text-center">{items.map((i) => i.name).join(", ")}</p> : null}
    </div>
  );
}

function ShopStep({ shop, next }: { shop: Shop | null; next: () => void }) {
  const t = useText();
  const [language, setLanguage] = useState<string>(shop?.post_language ?? "Sinhala");
  const [problem, setProblem] = useState("");
  const [busy, begin] = useTransition();
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const v = { ...Object.fromEntries(new FormData(e.currentTarget)), post_language: language };
        setProblem("");
        begin(async () => {
          try {
            const r = await saveShop(v);
            if (r.ok) next();
            else setProblem(problemText(t, r.problem));
          } catch {
            setProblem(t.common.offline);
          }
        });
      }}
    >
      <Say title={t.setup.shopSay} mood="happy" />
      <div className="l-card grid gap-5">
        <label className="l-field"><span>{t.setup.shopName}</span><input className="l-input" name="name" required maxLength={80} defaultValue={shop?.name} autoComplete="organization" /><small>{t.setup.shopNameHint}</small></label>
        <label className="l-field"><span>{t.setup.about}</span><input className="l-input" name="about" maxLength={300} defaultValue={shop?.about} placeholder={t.setup.aboutHint} /></label>
        <label className="l-field"><span>{t.setup.phone}</span><input className="l-input" name="phone" required minLength={6} maxLength={30} inputMode="tel" autoComplete="tel" defaultValue={shop?.phone} placeholder="077 123 4567" /></label>
        <Chips name="post_language" label={t.setup.language} value={language} onChange={setLanguage} options={LANGUAGES.map((l) => ({ value: l as string, label: t.lang[l] }))} />
      </div>
      {problem ? <p className="l-problem" role="alert">{problem}</p> : null}
      <div className="l-dock bare"><button className="l-main" disabled={busy}>{t.common.next}</button></div>
    </form>
  );
}

function StyleStep({ first, samples }: { first: string; samples: string[] }) {
  const t = useText();
  const router = useRouter();
  const [style, setStyle] = useState(first);
  const [problem, setProblem] = useState("");
  const [busy, begin] = useTransition();
  return (
    <>
      <Say title={t.setup.styleSay}>{t.setup.styleSub}</Say>
      <StyleCards value={style} onChange={setStyle} samples={samples} label={t.settings.style} />
      {problem ? <p className="l-problem" role="alert">{problem}</p> : null}
      <div className="l-dock bare">
        <button
          type="button" className="l-main" disabled={busy}
          onClick={() => begin(async () => {
            try {
              const r = await finishSetup(style);
              if (r.ok) router.push("/");
              else setProblem(problemText(t, r.problem));
            } catch {
              setProblem(t.common.offline);
            }
          })}
        >
          {t.setup.finish}
        </button>
      </div>
    </>
  );
}
