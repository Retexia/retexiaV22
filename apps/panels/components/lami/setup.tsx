"use client";

import { cn } from "@retexia/ui";
import { GraduationCap, HeartHandshake, MapPin, Package, Phone, Plane, Scissors, Shapes, Shirt, ShoppingBag, Sparkles, Star, UtensilsCrossed, WandSparkles, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { finishSetup, saveProfile, saveShop } from "@/app/lami/actions";
import { ASKS, asksFor, BUYER_KEYS, BUYERS, deliveryLine, designOf, designsFor, GOALS, KIND_KEYS, KINDS, type Answers, type AskKey, type Buyer, type Goal, type Kind, type Profile } from "@/lib/lami/business";
import type { Shop } from "@/lib/lami/db";
import { LANGUAGES } from "@/lib/lami/options";
import { fill, problemText } from "@/lib/lami/text";
import { AskFields } from "./ask-fields";
import { DesignPic, DesignPicker } from "./designs";
import { Say } from "./face";
import { Chips } from "./fields";
import { useT, useText } from "./lang";
import { LogoForm } from "./logo-form";
import { ProductForm } from "./product-form";

type Item = { id: string; name: string; price: string };
type Props = { step: number; shop: Shop | null; profile: Profile | null; items: Item[] };
export const STEPS = 8;

const ICON: Record<Kind, LucideIcon> = { food: UtensilsCrossed, classes: GraduationCap, shop: ShoppingBag, beauty: Scissors, fashion: Shirt, services: Wrench, travel: Plane, maker: Package, other: Shapes };
const GOAL_ICON: Record<Goal, LucideIcon> = { orders: ShoppingBag, messages: Phone, students: GraduationCap, visits: MapPin, brand: Star };

/** One question at a time. Every step is saved, so people can leave and come back, or change one answer later. */
export function Setup({ step, shop, profile, items }: Props) {
  const tx = useText(), router = useRouter(), ready = Boolean(shop?.ready);
  const go = (n: number) => router.push(`/welcome?step=${n}`);
  const body = step === 1 ? <ShopStep shop={shop} next={() => go(2)} />
    : step === 2 ? <KindStep first={profile?.kind ?? null} next={() => go(3)} />
    : step === 3 ? <GoalStep shop={shop} profile={profile} next={() => go(4)} />
    : step === 4 ? <DetailStep profile={profile} next={() => go(5)} />
    : step === 5 ? <LookStep shop={shop} profile={profile} next={() => go(6)} />
    : step === 6 ? <ProductStep kind={profile?.kind ?? "other"} items={items} next={() => go(7)} />
    : step === 7 ? <DesignStep profile={profile} english={shop?.post_language === "English"} next={() => go(8)} />
    : <LastStep shop={shop!} profile={profile!} items={items} ready={ready} />;
  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-1.5" aria-label={fill(tx.setup.step, { n: step, all: STEPS })} role="img">
        {Array.from({ length: STEPS }, (_, i) => <span key={i} className="h-2 flex-1 rounded-full transition-colors duration-300" style={{ background: i < step ? "var(--l-blue)" : "var(--l-sky)" }} />)}
      </div>
      <div className={cn("grid items-start gap-6", step > 1 && step < 7 && "lg:grid-cols-[minmax(0,1fr)_300px]")}>
        <div key={step} className="grid min-w-0 gap-5">
          {body}
          {step > 1 ? <Link href={`/welcome?step=${step - 1}`} className="l-link mx-auto">{tx.common.back}</Link> : null}
        </div>
        {step > 1 && step < 7 ? <aside className="sticky top-6 hidden lg:block"><Knows shop={shop} profile={profile} items={items} /></aside> : null}
      </div>
    </div>
  );
}

/** Save, then go on. The same kind words for every problem. */
function useSave() {
  const tx = useText();
  const [problem, setProblem] = useState(""), [busy, begin] = useTransition();
  const save = (job: () => Promise<{ ok: boolean; problem?: string }>, then: () => void) => {
    setProblem("");
    begin(async () => {
      try {
        const r = await job();
        if (r.ok) then();
        else setProblem(problemText(tx, r.problem));
      } catch {
        setProblem(tx.common.offline);
      }
    });
  };
  return { problem, busy, save };
}

function Frame({ title, sub, problem, busy, onNext, button, off, children }: { title: string; sub?: ReactNode; problem: string; busy: boolean; onNext: () => void; button?: string; off?: boolean; children: ReactNode }) {
  const tx = useText();
  return (
    <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); onNext(); }}>
      <Say title={title} mood="happy">{sub}</Say>
      {children}
      {problem ? <p className="l-problem" role="alert">{problem}</p> : null}
      <div className="l-dock bare"><button className="l-main" disabled={busy || off}>{button ?? tx.common.next}</button></div>
    </form>
  );
}

function ShopStep({ shop, next }: { shop: Shop | null; next: () => void }) {
  const tx = useText(), { problem, busy, save } = useSave();
  const [v, setV] = useState({ name: shop?.name ?? "", phone: shop?.phone ?? "", post_language: (shop?.post_language ?? "Sinhala") as string });
  return (
    <Frame title={tx.setup.shopSay} problem={problem} busy={busy} onNext={() => save(() => saveShop({ ...v, about: shop?.about ?? "" }), next)}>
      <div className="l-card grid gap-5">
        <label className="l-field"><span>{tx.setup.shopName}</span><input className="l-input" required maxLength={80} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} autoComplete="organization" /><small>{tx.setup.shopNameHint}</small></label>
        <label className="l-field"><span>{tx.setup.phone}</span><input className="l-input" required minLength={6} maxLength={30} inputMode="tel" autoComplete="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} placeholder="077 123 4567" /></label>
        <Chips name="post_language" label={tx.setup.language} value={v.post_language} onChange={(post_language) => setV({ ...v, post_language })} options={LANGUAGES.map((l) => ({ value: l as string, label: tx.lang[l] }))} />
      </div>
    </Frame>
  );
}

function KindStep({ first, next }: { first: Kind | null; next: () => void }) {
  const t = useT(), { problem, busy, save } = useSave();
  const [kind, setKind] = useState<Kind | null>(first);
  return (
    <Frame title={t("What kind of business is it?", "මොන වගේ ව්‍යාපාරයක්ද?")} sub={t("Then I'll ask only what matters for you.", "එතකොට මම අහන්නේ ඔයාට වැදගත් දේවල් විතරයි.")} problem={problem} busy={busy} off={!kind} onNext={() => save(() => saveProfile({ kind }), next)}>
      <fieldset>
        <legend className="sr-only">{t("Kind of business", "ව්‍යාපාරයේ වර්ගය")}</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {KIND_KEYS.map((k) => {
            const Icon = ICON[k];
            return (
              <label key={k} className="l-pick !p-4">
                <input className="l-hide" type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} aria-label={t(KINDS[k].en, KINDS[k].si)} />
                <span className="grid size-11 place-items-center rounded-md bg-brand-soft text-brand"><Icon aria-hidden size={22} /></span>
                <span className="mt-3 block leading-snug font-semibold">{t(KINDS[k].en, KINDS[k].si)}</span>
                <span className="mt-0.5 block type-small text-ink-muted">{t(KINDS[k].eg.en, KINDS[k].eg.si)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </Frame>
  );
}

function GoalStep({ shop, profile, next }: { shop: Shop | null; profile: Profile | null; next: () => void }) {
  const t = useT(), tx = useText(), { problem, busy, save } = useSave();
  const goals = KINDS[profile?.kind ?? "other"].goals as readonly Goal[];
  const [goal, setGoal] = useState<Goal | "">(profile?.goal && goals.includes(profile.goal) ? profile.goal : ""), [buyers, setBuyers] = useState<Buyer[]>(profile?.buyers ?? []), [about, setAbout] = useState(shop?.about ?? "");
  return (
    <Frame title={t("What do you need most?", "ඔයාට වැඩියෙන්ම ඕන මොකක්ද?")} sub={t("Every post will work for this.", "හැම පෝස්ට් එකක්ම හදන්නේ මේකට.")} problem={problem} busy={busy} off={!goal} onNext={() => save(() => saveProfile({ goal, buyers, about }), next)}>
      <fieldset>
        <legend className="sr-only">{t("Goal", "ඉලක්කය")}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {goals.map((g) => {
            const Icon = GOAL_ICON[g];
            return (
              <label key={g} className="l-pick !flex items-center gap-3 !p-4">
                <input className="l-hide" type="radio" name="goal" value={g} checked={goal === g} onChange={() => setGoal(g)} />
                <span className="grid size-10 flex-none place-items-center rounded-md bg-brand-soft text-brand"><Icon aria-hidden size={20} /></span>
                <span className="leading-snug font-semibold">{t(GOALS[g].en, GOALS[g].si)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="l-card grid gap-5">
        <fieldset>
          <legend className="mb-2 font-semibold">{t("Who buys from you?", "ඔයාගෙන් ගන්නේ කවුද?")}</legend>
          <div className="l-chips">
            {BUYER_KEYS.map((b) => (
              <label key={b} className="l-chip"><input className="l-hide" type="checkbox" checked={buyers.includes(b)} onChange={() => setBuyers((x) => (x.includes(b) ? x.filter((y) => y !== b) : [...x, b].slice(-8)))} />{t(BUYERS[b].en, BUYERS[b].si)}</label>
            ))}
          </div>
        </fieldset>
        <label className="l-field"><span>{t("Tell me about it in your own words", "ඔයාගේ වචනෙන් මේ ගැන කියන්න")}</span><textarea className="l-input" rows={3} maxLength={300} value={about} onChange={(e) => setAbout(e.target.value)} placeholder={tx.setup.aboutHint} /></label>
      </div>
    </Frame>
  );
}

function DetailStep({ profile, next }: { profile: Profile | null; next: () => void }) {
  const t = useT(), { problem, busy, save } = useSave();
  const kind = KINDS[profile?.kind ?? "other"], visits = profile?.goal === "visits";
  const [a, setA] = useState<Answers>(profile?.answers ?? {});
  const set = (k: keyof Answers, x: string) => setA((v) => ({ ...v, [k]: x }));
  const keys = [...kind.asks, "delivery", "delivery_price", "address", "website"] as (keyof Answers)[];
  return (
    <Frame
      title={t("Now the real details.", "දැන් ඇත්ත විස්තර.")} sub={t("Detailed posts need real details. Leave empty what you don't have. I never make things up.", "විස්තර තියෙන පෝස්ට් වලට ඇත්ත විස්තර ඕන. නැති ඒවා හිස්ව තියන්න. මම බොරු දාන්නේ නෑ.")}
      problem={problem} busy={busy} onNext={() => save(() => saveProfile({ answers: Object.fromEntries(keys.map((k) => [k, a[k] ?? ""])) }), next)}
    >
      <div className="l-card grid gap-5 md:grid-cols-2"><AskFields keys={kind.asks} value={a} onChange={set} /></div>
      {kind.delivery ? (
        <div className="l-card grid gap-5">
          <Chips name="delivery" label={t("Do you deliver?", "ඩිලිවරි කරනවද?")} value={a.delivery ?? ""} onChange={(x) => set("delivery", x)} options={[{ value: "island", label: t("All over Sri Lanka", "ලංකාව පුරාම") }, { value: "town", label: t("Around my area", "මගේ පැත්තට විතරයි") }, { value: "no", label: t("No", "නෑ") }]} />
          {a.delivery === "town" || a.delivery === "island" ? <label className="l-field"><span>{t("Delivery price (Rs)", "ඩිලිවරි ගාණ (රු.)")}</span><input className="l-input" inputMode="decimal" maxLength={12} value={a.delivery_price ?? ""} onChange={(e) => set("delivery_price", e.target.value)} placeholder="450" /><small>{t("Write 0 if it is free.", "නොමිලේ නම් 0 ලියන්න.")}</small></label> : null}
        </div>
      ) : null}
      <div className="l-card grid gap-5 md:grid-cols-2">
        <label className="l-field"><span>{t("Address", "ලිපිනය")}</span><input className="l-input" maxLength={200} autoComplete="street-address" value={a.address ?? ""} onChange={(e) => set("address", e.target.value)} placeholder={t("12 Main Street, Kandy", "12, ප්‍රධාන වීදිය, නුවර")} /><small>{visits ? t("I'll put it on your posts, so people can find you.", "මිනිස්සුන්ට හොයාගන්න පෝස්ට් වලට දානවා.") : t("For answers to customers. Not on every post.", "කස්ටමර්ස්ලාට උත්තර දෙන්න. හැම පෝස්ට් එකකම දාන්නේ නෑ.")}</small></label>
        <label className="l-field"><span>{t("Website", "වෙබ් අඩවිය")}</span><input className="l-input" inputMode="url" maxLength={80} value={a.website ?? ""} onChange={(e) => set("website", e.target.value)} placeholder="www.myshop.lk" /></label>
      </div>
    </Frame>
  );
}

const COLOURS = ["#d62828", "#f77f00", "#fcbf49", "#2a9d3a", "#0f766e", "#0077b6", "#1d3fbb", "#6d28d9", "#d6336c", "#6f4518", "#111827"];
function LookStep({ shop, profile, next }: { shop: Shop | null; profile: Profile | null; next: () => void }) {
  const t = useT(), tx = useText(), { problem, busy, save } = useSave();
  const [picked, setPicked] = useState<string[]>(profile?.colours ?? []), [found, setFound] = useState<string[]>([]), [own, setOwn] = useState("");
  const toggle = (c: string) => setPicked((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c].slice(-2)));
  const all = [...new Set([...found, ...picked, ...COLOURS])];
  return (
    <Frame title={tx.setup.logoSay} sub={t("I'll put it on your posts and use your colours. No logo? I'll write your shop's name.", "පෝස්ට් වලට දාලා ඔයාගේ පාට පාවිච්චි කරනවා. ලෝගෝ එකක් නැත්නම් කඩේ නම ලියන්නම්.")} problem={problem} busy={busy} onNext={() => save(() => saveProfile({ colours: picked }), next)}>
      <div className="l-card"><LogoForm has={Boolean(shop?.logo_path)} version={shop?.logo_path?.slice(-12) ?? ""} onColours={(c) => { setFound(c); if (c.length) setPicked(c); }} /></div>
      <fieldset className="l-card">
        <legend className="float-left mb-1 w-full font-semibold">{t("Your colours", "ඔයාගේ පාට")}</legend>
        <p className="l-note clear-both mb-3">{found.length ? t("I took these from your logo. Change them if you like.", "මේවා ගත්තේ ඔයාගේ ලෝගෝ එකෙන්. කැමති නම් මාරු කරන්න.") : t("Pick 1 or 2. Leave it empty and I'll choose what fits.", "1ක් හරි 2ක් තෝරන්න. හිස්ව තිබ්බොත් ගැළපෙන පාට මම තෝරන්නම්.")}</p>
        <div className="flex flex-wrap gap-2.5">
          {all.map((c) => <button key={c} type="button" aria-pressed={picked.includes(c)} aria-label={t(`Colour ${c}`, `පාට ${c}`)} onClick={() => toggle(c)} className={cn("size-11 rounded-full border border-line transition-hover focus-visible:focus-ring", picked.includes(c) && "ring-3 ring-brand ring-offset-2 ring-offset-surface-raised")} style={{ background: c }} />)}
          <label className="l-chip relative cursor-pointer">{t("Other colour", "වෙන පාටක්")}<input type="color" className="absolute inset-0 size-full cursor-pointer opacity-0" aria-label={t("Other colour", "වෙන පාටක්")} value={own || "#005de0"} onChange={(e) => { const c = e.target.value; setPicked((x) => [...x.filter((y) => y !== own && y !== c), c].slice(-2)); setOwn(c); }} /></label>
        </div>
      </fieldset>
    </Frame>
  );
}

function ProductStep({ kind, items, next }: { kind: Kind; items: Item[]; next: () => void }) {
  const t = useT(), tx = useText(), router = useRouter();
  const people = kind === "classes" || kind === "services" || kind === "beauty" || kind === "travel";
  const say = kind === "food" ? t("Show me your best dish.", "ඔයාගේ හොඳම කෑම එක පෙන්නන්න.")
    : kind === "classes" ? t("Show me the teacher or the class.", "ගුරුවරයාව හරි පන්තිය හරි පෙන්නන්න.")
    : people ? t("Show me your work, your place or your team.", "ඔයාගේ වැඩ, තැන හරි කණ්ඩායම හරි පෙන්නන්න.") : tx.setup.productSay;
  return (
    <>
      <Say title={say}>{people ? t("Use a clear photo. If a person is in it, make sure they said yes.", "පැහැදිලි ෆොටෝ එකක් දාන්න. කෙනෙක් ඉන්නවා නම් එයාගේ අවසරය තියෙන්න ඕන.") : tx.setup.productSub}</Say>
      {items.length ? (
        <div className="l-card grid gap-3">
          <p className="font-semibold">{t("I already have:", "මං ළඟ දැනට තියෙන ඒවා:")}</p>
          <p className="l-note">{items.slice(0, 8).map((i) => i.name).join(", ")}</p>
          <button type="button" className="l-main" onClick={next}>{tx.common.next}</button>
        </div>
      ) : null}
      <div className="l-card">
        <ProductForm
          onDone={() => { router.refresh(); next(); }}
          words={people ? { name: kind === "classes" ? t("Class or course name", "පන්තියේ හරි පාඨමාලාවේ නම") : t("Service name", "සේවාවේ නම"), price: kind === "classes" ? t("Fee (Rs)", "ගාස්තුව (රු.)") : undefined, hint: t("What people get, how long it takes…", "ලැබෙන දේවල්, යන කාලය…") } : undefined}
        />
      </div>
    </>
  );
}

function DesignStep({ profile, english, next }: { profile: Profile | null; english: boolean; next: () => void }) {
  const t = useT(), { problem, busy, save } = useSave(), kind = profile?.kind ?? "other";
  const [picked, setPicked] = useState<string[]>(profile?.designs ?? []);
  return (
    <Frame title={t("Which of these feels like you?", "මේවයින් ඔයාට ගැළපෙන්නේ මොකක්ද?")} sub={t("Pick 1 or 2. They show me your taste. Every post still gets its own new look.", "1ක් හරි 2ක් තෝරන්න. ඒකෙන් මම ඔයාගේ රසය අඳුනගන්නවා. ඒත් හැම පෝස්ට් එකක්ම හදන්නේ අලුත් පෙනුමකින්.")} problem={problem} busy={busy} off={!picked.length} onNext={() => save(() => saveProfile({ designs: picked }), next)}>
      {english ? <p className="rounded-md bg-warning-soft px-4 py-3 type-body text-ink">{t("These designs are ready for Sinhala posts. English comes next. Until then your English posts use the simple looks.", "මේ ඩිසයින් දැනට සිංහල පෝස්ට් වලට විතරයි. ඊළඟට ඉංග්‍රීසි. එතකන් ඔයාගේ ඉංග්‍රීසි පෝස්ට් සරල පෙනුමෙන් හදනවා.")}</p> : null}
      <DesignPicker kind={kind} value={picked} onChange={setPicked} disabled={busy} />
      <button type="button" className="l-link mx-auto" disabled={busy} onClick={() => { const two = designsFor(kind).slice(0, 2).map((d) => d.value as string); setPicked(two); save(() => saveProfile({ designs: two }), next); }}><Sparkles aria-hidden size={16} className="me-1.5" />{t("Let Lami choose for me", "ලාමිට තෝරන්න දෙන්න")}</button>
    </Frame>
  );
}

function LastStep({ shop, profile, items, ready }: { shop: Shop; profile: Profile; items: Item[]; ready: boolean }) {
  const t = useT(), router = useRouter(), { problem, busy, save } = useSave();
  const [a, setA] = useState<Answers>({});
  // Only what the picked designs show and the owner has not told me yet.
  const [missing] = useState(() => [...new Set(profile.designs.flatMap((d) => asksFor(d, profile.kind)))].filter((k) => !profile.answers[k]));
  const done = (to: string) => save(async () => {
    if (Object.values(a).some((x) => x?.trim())) { const r = await saveProfile({ answers: a }); if (!r.ok) return r; }
    return finishSetup();
  }, () => router.push(to));
  const first = items[0];
  return (
    <Frame
      title={t("This is what I understood.", "මට තේරුණේ මෙහෙමයි.")} sub={t("Is it right? You can change everything later too.", "හරිද? පස්සෙත් ඔක්කොම වෙනස් කරන්න පුළුවන්.")} problem={problem} busy={busy}
      button={ready ? t("Save", "සේව් කරන්න") : t("Make my first post", "මගේ පළවෙනි පෝස්ට් එක හදමු")} onNext={() => done(ready || !first ? "/settings" : `/new?product=${first.id}`)}
    >
      <Knows shop={shop} profile={profile} items={items} full />
      {missing.length ? (
        <div className="l-card grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2"><h2 className="l-h2 flex items-center gap-2"><WandSparkles aria-hidden size={18} />{t("Your designs can also show these", "ඔයාගේ ඩිසයින් වල මේවත් පෙන්නන්න පුළුවන්")}</h2><p className="l-note mt-1">{t("Fill in what you have. Empty ones are left out.", "තියෙන ඒවා විතරක් දාන්න. හිස් ඒවා දාන්නේ නෑ.")}</p></div>
          <AskFields keys={missing} value={a} onChange={(k: AskKey, x) => setA((v) => ({ ...v, [k]: x }))} />
        </div>
      ) : null}
      {ready ? null : <button type="button" className="l-link mx-auto" disabled={busy} onClick={() => done("/")}>{t("Look around first", "මුලින්ම වටේ බලන්නම්")}</button>}
    </Frame>
  );
}

/** What Lami knows about the business so far. It fills up while the owner answers. */
function Knows({ shop, profile, items, full }: { shop: Shop | null; profile: Profile | null; items: Item[]; full?: boolean }) {
  const t = useT(), tx = useText(), a = profile?.answers ?? {}, kind = profile ? KINDS[profile.kind] : null;
  const best = profile?.designs.length ? profile.designs.map((d) => designOf(d)!).filter(Boolean) : profile ? designsFor(profile.kind).slice(0, 1) : [];
  const told = kind ? (kind.asks as readonly AskKey[]).filter((k) => a[k]) : [];
  const rows: [string, string, number][] = [
    [t("Shop", "කඩේ"), [shop?.name, shop?.phone].filter(Boolean).join(" · "), 1],
    [t("Business", "ව්‍යාපාරය"), kind ? t(kind.en, kind.si) : "", 2],
    [t("You need", "ඔයාට ඕන"), profile?.goal ? t(GOALS[profile.goal].en, GOALS[profile.goal].si) : "", 3],
    [t("Who buys", "ගන්න අය"), (profile?.buyers ?? []).map((b) => (BUYERS[b] ? t(BUYERS[b].en, BUYERS[b].si) : "")).filter(Boolean).join(", "), 3],
    ...(full && shop?.about ? [[t("In your words", "ඔයාගේ වචනෙන්"), shop.about, 3] as [string, string, number]] : []),
    ...(full ? told.map((k): [string, string, number] => [t(ASKS[k].en, ASKS[k].si), a[k]!, 4]) : told.length ? [[t("Details", "විස්තර"), t(told.length === 1 ? "1 answer" : `${told.length} answers`, `උත්තර ${told.length}ක්`), 4] as [string, string, number]] : []),
    ...(deliveryLine(a) ? [[t("On your posts", "පෝස්ට් වල යන්නේ"), deliveryLine(a), 4] as [string, string, number]] : []),
    ...(full && a.address ? [[t("Address", "ලිපිනය"), a.address, 4] as [string, string, number]] : []),
    ...(items.length ? [[t("To show", "පෙන්නන්න තියෙන"), items.slice(0, 5).map((i) => i.name).join(", "), 6] as [string, string, number]] : []),
  ];
  return (
    <section className={cn("l-card grid gap-4", full && best.length && "md:grid-cols-[minmax(0,1fr)_minmax(0,260px)]")} aria-label={t("What Lami knows", "ලාමි දන්න දේවල්")}>
      <div className="grid content-start gap-3">
        {full ? null : <h2 className="l-h2 flex items-center gap-2"><HeartHandshake aria-hidden size={18} />{t("What I know so far", "මම දැනට දන්න දේවල්")}</h2>}
        <dl className="grid gap-2.5">
          {rows.filter(([, v]) => v).map(([k, v, n]) => (
            <div key={k} className="flex items-start justify-between gap-3 border-b border-line pb-2.5 last:border-0 last:pb-0">
              <div className="min-w-0"><dt className="type-small text-ink-muted">{k}</dt><dd className="type-body break-words whitespace-pre-line text-ink">{v}</dd></div>
              {full ? <Link href={`/welcome?step=${n}`} aria-label={`${tx.common.change}: ${k}`} className="l-link flex-none type-small">{tx.common.change}</Link> : null}
            </div>
          ))}
        </dl>
        {profile?.colours.length ? <div className="flex items-center gap-2"><span className="type-small text-ink-muted">{t("Your colours", "ඔයාගේ පාට")}</span>{profile.colours.map((c) => <span key={c} className="size-6 rounded-full border border-line" style={{ background: c }} />)}</div> : null}
      </div>
      {best.length ? (
        <div className="grid content-start gap-2">
          <p className="type-small text-ink-muted">{profile?.designs.length ? t("Your designs", "ඔයාගේ ඩිසයින්") : t("A post could look like this", "පෝස්ට් එකක් මේ වගේ වෙන්න පුළුවන්")}</p>
          <div className={cn("grid gap-2", best.length > 1 && "grid-cols-2")}>{best.map((d) => <div key={d.key} className="overflow-hidden rounded-md" style={{ aspectRatio: "4 / 5" }}><DesignPic k={d.key} alt={t(d.en, d.si)} /></div>)}</div>
          {full ? <Link href="/welcome?step=7" className="l-link type-small">{t("Change designs", "ඩිසයින් මාරු කරන්න")}</Link> : null}
        </div>
      ) : null}
    </section>
  );
}
