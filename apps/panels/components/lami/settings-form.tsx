"use client";

import { ClipboardList } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveSettings } from "@/app/lami/actions";
import { designOf, type Profile } from "@/lib/lami/business";
import type { Shop } from "@/lib/lami/db";
import { LANGUAGES } from "@/lib/lami/options";
import { problemText } from "@/lib/lami/text";
import { Chips, StyleCards } from "./fields";
import { DesignPic } from "./designs";
import { useT, useText } from "./lang";
import { LogoForm } from "./logo-form";

const pick = (s: Shop) => ({ name: s.name, about: s.about, phone: s.phone, post_language: s.post_language as string, ui_language: s.ui_language as string, style: s.style, rules: s.rules });

export function SettingsForm({ shop, profile, samples, signOut }: { shop: Shop; profile: Profile | null; samples: string[]; signOut: string }) {
  const t = useText(), say = useT();
  const router = useRouter();
  const [saved, setSaved] = useState(pick(shop));
  const [v, setV] = useState(saved);
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState<"" | "saved">("");
  const [busy, begin] = useTransition();
  const set = (k: keyof typeof v) => (value: string) => { setNote(""); setV((x) => ({ ...x, [k]: value })); };
  const designs = (profile?.designs ?? []).map(designOf).filter((d) => d !== null), simple = !designs.length || v.post_language !== "Sinhala";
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
      <h1 className="type-h1 text-ink">{t.settings.say}</h1>
      <Link href={profile?.goal && designs.length ? "/welcome?step=8" : "/welcome?step=2"} className="l-card flex items-center gap-4 transition-hover hover:border-brand focus-visible:focus-ring">
        <span className="grid size-12 flex-none place-items-center rounded-md bg-brand-soft text-brand"><ClipboardList aria-hidden size={24} /></span>
        <span className="min-w-0"><span className="l-h2 block">{say("What Lami knows about your business", "ඔයාගේ ව්‍යාපාරය ගැන ලාමි දන්න දේවල්")}</span><span className="l-note block">{profile?.goal ? say("Check your answers and change them", "උත්තර බලලා වෙනස් කරන්න") : say("Answer a few questions, so your posts have real details", "ප්‍රශ්න කීපයකට උත්තර දෙන්න. එතකොට පෝස්ට් වල ඇත්ත විස්තර එනවා")}</span></span>
      </Link>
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
          {designs.length ? (
            <div className="l-card flex flex-wrap items-center gap-4">
              {designs.map((d) => <figure key={d.key} className="w-28"><div className="overflow-hidden rounded-md" style={{ aspectRatio: "4 / 5" }}><DesignPic k={d.key} /></div><figcaption className="mt-1.5 type-small font-semibold">{say(d.en, d.si)}</figcaption></figure>)}
              <Link href="/welcome?step=7" className="l-soft">{say("Change designs", "ඩිසයින් මාරු කරන්න")}</Link>
            </div>
          ) : null}
          {designs.length && simple ? <p className="l-note">{say("Your designs are for Sinhala posts for now. Your English posts use this look:", "ඔයාගේ ඩිසයින් දැනට සිංහල පෝස්ට් වලට විතරයි. ඉංග්‍රීසි පෝස්ට් වලට යන්නේ මේ පෙනුම:")}</p> : null}
          {simple ? <StyleCards label={t.settings.style} value={v.style} onChange={set("style")} samples={samples} /> : null}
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
      {problem ? <p className="l-problem" role="alert">{problem}</p> : null}
      <p role="status" className="text-center font-semibold empty:hidden lg:text-start">{note ? t.common.saved : null}</p>
      {changed ? <div className="l-dock"><button form="lami-settings" className="l-main" disabled={busy}>{t.settings.save}</button></div> : null}
      <a href={signOut} className="l-link max-lg:mx-auto">{t.common.signOut}</a>
    </div>
  );
}
