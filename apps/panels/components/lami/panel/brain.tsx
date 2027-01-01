"use client";

import { Badge, Button, Card, cn, Dialog, Input, RadioCards, Switch, Textarea } from "@retexia/ui";
import { Check, GraduationCap, Lock, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { forget, saveBrain, teach } from "@/app/lami/manager-actions";
import type { Brain } from "@/lib/lami/brain/types";
import { TOPICS } from "@/lib/lami/brain/types";
import { TOPIC } from "@/lib/lami/words";
import { Face } from "../face";
import { useLang, useT } from "../lang";
import { Field, Modes, useAct } from "./bits";
import { TasteCard, type Learned } from "./taste-card";

type Faq = { id: string; question: string; answer: string };
const KEYS = ["tone", "reply_length", "emojis", "address", "delivery", "payment", "returns", "hours", "extra", "never_say", "human_words", "take_orders", "posts_a_day", "stories_a_day", "post_times", "story_times", "mix"] as const;

export function BrainView({ brain, faqs, left, missed, facts, taste }: { taste: Learned; brain: Brain; faqs: Faq[]; left: number; missed: { id: string; last_text: string }[]; facts: { products: number; withFacts: number; about: boolean } }) {
  const t = useT(), i = useLang() === "si" ? 1 : 0;
  const { act, busy } = useAct();
  const [v, setV] = useState(brain), [saved, setSaved] = useState(brain), [human, setHuman] = useState(brain.human_words.join(", ")), [faq, setFaq] = useState<{ id?: string; question: string; answer: string } | null>(null);
  const set = <K extends keyof Brain>(k: K, value: Brain[K]) => setV((x) => ({ ...x, [k]: value }));
  const typed = (k: "address" | "delivery" | "payment" | "returns" | "extra" | "never_say") => ({ value: v[k], onChange: (e: { target: { value: string } }) => set(k, e.target.value) });
  const next = { ...v, human_words: human.split(",").map((x) => x.trim()).filter(Boolean) };
  const picked = (b: Brain) => JSON.stringify(KEYS.map((k) => b[k])), changed = picked(next) !== picked(saved);
  const save = () => act("save", () => saveBrain(Object.fromEntries(KEYS.map((k) => [k, next[k]]))), t("Lami remembers it.", "ලාමි මතක තියාගත්තා."), () => { setSaved(next); setV(next); });
  const times = (k: "post_times" | "story_times", n: number) => (at: number, value: string) => set(k, Array.from({ length: Math.max(1, n) }, (_, x) => (x === at ? value : (v[k][x] ?? v[k].at(-1) ?? "18:30"))));
  const knows = [
    [facts.about, t("What you sell", "ඔයා විකුණන දේ"), "/settings"], [facts.products > 0, t("Your products", "ඔයාගේ බඩු"), "/products"], [facts.products > 0 && facts.withFacts === facts.products, t("Facts for every product", "හැම බඩුවකම විස්තර"), "/products"],
    [Boolean(saved.delivery), t("Delivery", "ඩිලිවරි"), "#shop"], [Boolean(saved.payment), t("Payment", "ගෙවීම්"), "#shop"], [Boolean(saved.returns), t("Returns", "ආපහු ගැනීම"), "#shop"], [faqs.length >= 3, t("3 answers from you", "ඔයාගේ උත්තර 3ක්"), "#teach"],
  ] as [boolean, string, string][];
  const n = knows.filter((k) => k[0]).length;

  return (
    <div className="grid gap-6">
      <header className="grid gap-1"><h1 className="type-h1 text-ink">{t("Lami's brain", "ලාමිගේ මොළේ")}</h1><p className="type-body text-ink-muted">{t("Everything he knows about your shop, and how he talks.", "ඔයාගේ කඩේ ගැන එයා දන්න හැම දේම, කතා කරන විදිහත්.")}</p></header>
      <Card as="section" className="grid gap-5 !p-5 md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:gap-7">
        <Face size={96} mood={n === knows.length ? "happy" : "think"} />
        <div className="grid gap-3">
          <p className="type-h3 text-ink">{n === knows.length ? t("I know your shop well. Try me!", "මම ඔයාගේ කඩේ හොඳට දන්නවා. ටෙස්ට් කරලා බලන්න!") : t(`I know ${n} of ${knows.length} important things.`, `වැදගත් දේවල් ${knows.length}න් ${n}ක් මම දන්නවා.`)}</p>
          <ul className="flex flex-wrap gap-2">{knows.map(([ok, label, href]) => <li key={label}>{ok ? <Badge tone="success"><Check aria-hidden size={12} strokeWidth={3} />{label}</Badge> : <a href={href} className="inline-flex min-h-7 items-center gap-1 rounded-sm border border-dashed border-line-strong px-2 py-0.5 type-caption text-ink-muted transition-hover hover:border-brand hover:text-brand focus-visible:focus-ring"><Plus aria-hidden size={12} />{label}</a>}</li>)}</ul>
          <p className="type-small text-ink-muted">{t(`${left} answers left this month.`, `මේ මාසේ උත්තර ${left}ක් ඉතුරුයි.`)}</p>
        </div>
      </Card>
      <TasteCard taste={taste} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="grid gap-6">
        <Section id="teach" title={t("Teach Lami", "ලාමිට කියලා දෙන්න")} sub={t("Write a question your customers ask, and your own answer.", "කස්ටමර්ස්ලා අහන ප්‍රශ්නයක් සහ ඔයාගේ උත්තරේ ලියන්න.")} action={<Button size="sm" icon={<Plus aria-hidden size={14} />} onClick={() => setFaq({ question: "", answer: "" })}>{t("Add", "එකතු කරන්න")}</Button>}>
          {missed.length ? <div className="grid gap-2 rounded-md bg-warning-soft p-4"><p className="type-label text-ink">{t("I couldn't answer these. Can you teach me?", "මේවට උත්තර දෙන්න බැරි වුණා. කියලා දෙනවද?")}</p>{missed.map((m) => <button key={m.id} type="button" onClick={() => setFaq({ question: m.last_text.slice(0, 300), answer: "" })} className="flex min-h-9 items-center gap-2 text-left type-body text-ink underline-offset-4 hover:underline focus-visible:focus-ring"><GraduationCap aria-hidden size={16} className="shrink-0 text-warning" />{m.last_text}</button>)}</div> : null}
          {faqs.length ? <ul className="grid divide-y divide-line">{faqs.map((q) => <li key={q.id} className="flex items-start gap-2 py-3 first:pt-0"><div className="min-w-0 flex-1"><p className="type-label text-ink">{q.question}</p><p className="type-body whitespace-pre-line text-ink-muted">{q.answer}</p></div><button type="button" onClick={() => setFaq(q)} aria-label={`${t("Change", "වෙනස් කරන්න")}: ${q.question}`} className="grid size-9 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-surface-sunk hover:text-ink focus-visible:focus-ring"><Pencil aria-hidden size={14} /></button><button type="button" disabled={busy === q.id} onClick={() => void act(q.id, () => forget(q.id), t("Forgotten", "අමතක කළා"))} aria-label={`${t("Forget", "අමතක කරන්න")}: ${q.question}`} className="grid size-9 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-surface-sunk hover:text-danger focus-visible:focus-ring"><Trash2 aria-hidden size={14} /></button></li>)}</ul>
            : <div className="flex flex-wrap gap-2">{[t("Do you deliver to Jaffna?", "යාපනයට ඩිලිවරි තියෙනවද?"), t("Can I pay when it comes?", "ආවම ගෙවන්න පුළුවන්ද?"), t("Is there a warranty?", "වොරන්ටි තියෙනවද?")].map((q) => <button key={q} type="button" onClick={() => setFaq({ question: q, answer: "" })} className="min-h-9 rounded-full border border-line px-3 type-small text-ink transition-hover hover:border-brand focus-visible:focus-ring">{q}</button>)}</div>}
        </Section>
        <Section id="shop" title={t("Your shop's facts", "ඔයාගේ කඩේ විස්තර")} sub={t("He copies prices and days from here, so write them exactly.", "ගාස්තු, දවස් ගන්නේ මෙතනින්. හරියටම ලියන්න.")}>
          <Field label={t("Delivery", "ඩිලිවරි")}><Textarea rows={2} className="!min-h-0" maxLength={400} {...typed("delivery")} placeholder={t("Island-wide Rs 350, 2 to 3 days", "දිවයින පුරාම රු. 350, දවස් 2-3")} /></Field>
          <Field label={t("Payment", "ගෙවීම්")}><Textarea rows={2} className="!min-h-0" maxLength={300} {...typed("payment")} placeholder={t("Cash on delivery or bank transfer", "බඩු අතට ලැබුණම ගෙවන්න, නැත්නම් බැංකුවට")} /></Field>
          <Field label={t("Returns", "ආපහු ගැනීම")}><Textarea rows={2} className="!min-h-0" maxLength={300} {...typed("returns")} placeholder={t("Tell us within 3 days if it's broken", "කැඩිලා නම් දවස් 3ක් ඇතුළත කියන්න")} /></Field>
          <Field label={t("Shop address", "කඩේ ලිපිනය")}><Input maxLength={200} {...typed("address")} /></Field>
          <Field label={t("Open hours", "විවෘත වෙලාව")} labelAs="legend"><div className="grid gap-3"><Switch checked={v.hours.always} onCheckedChange={(x) => set("hours", { ...v.hours, always: x })} label={t("Always open online", "ඔන්ලයින් හැම වෙලේම")} />{v.hours.always ? null : <div className="grid grid-cols-2 gap-3"><Input type="time" aria-label={t("Opens", "අරින වෙලාව")} value={v.hours.from} onChange={(e) => set("hours", { ...v.hours, from: e.target.value })} /><Input type="time" aria-label={t("Closes", "වහන වෙලාව")} value={v.hours.to} onChange={(e) => set("hours", { ...v.hours, to: e.target.value })} /></div>}</div></Field>
          <Field label={t("Anything else he should know", "එයා දැනගන්න ඕන වෙන දේවල්")}><Textarea rows={3} className="!min-h-0" maxLength={1500} {...typed("extra")} /></Field>
        </Section>
        </div>
        <div className="grid gap-6">
        <Section id="talk" title={t("How he talks", "කතා කරන විදිහ")}>
          <RadioCards name="tone" columns={2} value={v.tone} onChange={(x) => set("tone", x as Brain["tone"])} options={[{ value: "friendly", label: t("Friendly", "මිත්‍රශීලී"), description: t("Like a helpful friend", "උදව් කරන යාළුවෙක් වගේ") }, { value: "funny", label: t("Funny", "විහිළු"), description: t("Small jokes, never rude", "පොඩි විහිළු එක්ක") }, { value: "polite", label: t("Polite", "ගෞරවනීය"), description: t("Respectful, sir and madam", "සර්, මිස් කියලා") }, { value: "premium", label: t("Premium", "ප්‍රිමියම්"), description: t("Calm and elegant", "සන්සුන්, ලස්සන") }]} />
          <Modes label={t("Length", "දිග")} value={v.reply_length} onChange={(x) => set("reply_length", x as Brain["reply_length"])} options={[{ value: "short", label: t("Short answers", "කෙටි උත්තර") }, { value: "medium", label: t("With more detail", "විස්තර එක්ක") }]} />
          <Switch checked={v.emojis} onCheckedChange={(x) => set("emojis", x)} label={t("Use emojis 😊", "ඉමෝජි දාන්න 😊")} />
          <Field label={t("Words he must never say", "කවදාවත් කියන්න එපා වචන")}><Input maxLength={500} {...typed("never_say")} placeholder={t("cheap, other shops' names", "චීප්, වෙන කඩ වල නම්")} /></Field>
        </Section>
          <Section id="orders" title={t("Orders and hand-over", "ඕඩර්ස් සහ ඔයාට දෙන වෙලාව")}>
            <Switch checked={v.take_orders} onCheckedChange={(x) => set("take_orders", x)} label={t("Take orders in the chat", "චැට් එකෙන් ඕඩර්ස් ගන්න")} description={t("He asks for name, phone and address, then saves the order.", "නම, ෆෝන්, ලිපිනය අහලා ඕඩර් එක සේව් කරනවා.")} />
            <Field label={t("Call me when a customer says", "කස්ටමර් මේවා කිව්වොත් මට කතා කරන්න")} hint={t("Split with commas. Lami stops and gives you the chat.", "කොමා වලින් වෙන් කරන්න. ලාමි නවතිලා චැට් එක ඔයාට දෙනවා.")}><Textarea rows={2} className="!min-h-0" value={human} onChange={(e) => setHuman(e.target.value)} /></Field>
            <p className="flex gap-3 rounded-md bg-surface-sunk p-4 type-body text-ink"><ShieldCheck aria-hidden size={20} className="mt-0.5 shrink-0 text-success" /><span>{t("Always on: he never invents a price, a phone number, an offer or a health promise. If he isn't sure, he asks you.", "හැම වෙලේම: මිලක්, නම්බර් එකක්, ඕෆර් එකක්, සෞඛ්‍ය පොරොන්දුවක් තනියම හදන්නේ නෑ. ෂුවර් නැත්නම් ඔයාගෙන් අහනවා.")}</span></p>
            <p className="flex gap-3 rounded-md bg-surface-sunk p-4 type-body text-ink"><Lock aria-hidden size={20} className="mt-0.5 shrink-0 text-ink-muted" /><span>{t("Health products are never sold on WhatsApp. He gives your phone number. This can't be switched off.", "සෞඛ්‍ය නිෂ්පාදන WhatsApp එකේ විකුණන්නේ නෑ. ෆෝන් නම්බර් එක දෙනවා. මේක ඕෆ් කරන්න බෑ.")}</span></p>
          </Section>
          <Section id="plan" title={t("Posting plan", "පෝස්ට් සැලැස්ම")}>
            <div className="grid grid-cols-2 gap-4">{([["posts_a_day", "post_times", t("Posts a day", "දවසට පෝස්ට්")], ["stories_a_day", "story_times", t("Stories a day", "දවසට ස්ටෝරි")]] as const).map(([k, tk, label]) => <div key={k} className="grid content-start gap-2"><Field label={label}><Input type="number" min={0} max={5} value={v[k]} onChange={(e) => set(k, Math.max(0, Math.min(5, Math.round(Number(e.target.value) || 0))))} /></Field>{Array.from({ length: v[k] }, (_, at) => <Input key={at} type="time" aria-label={`${label} ${at + 1}`} value={v[tk][at] ?? v[tk].at(-1) ?? "18:30"} onChange={(e) => times(tk, v[k])(at, e.target.value)} />)}</div>)}</div>
            <fieldset className="grid gap-3"><legend className="mb-1 type-label text-ink">{t("What to post about", "මොනවා ගැනද")}</legend>{TOPICS.filter((x) => x !== "occasion").map((x) => <label key={x} className="grid grid-cols-[110px_minmax(0,1fr)_40px] items-center gap-3 type-body text-ink">{TOPIC[x][i]}<input type="range" min={0} max={100} step={5} value={v.mix[x]} onChange={(e) => set("mix", { ...v.mix, [x]: Number(e.target.value) })} className="w-full accent-[var(--rx-brand)]" /><span className="text-right type-small text-ink-muted tabular-nums">{v.mix[x]}</span></label>)}</fieldset>
          </Section>
        </div>
      </div>

      {changed ? <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-20 flex items-center justify-between gap-3 rounded-lg border border-line-strong bg-surface-raised p-3 pl-5 shadow-soft lg:bottom-4"><p className="type-label text-ink">{t("Not saved yet", "තාම සේව් කරලා නෑ")}</p><div className="flex gap-2"><Button variant="ghost" size="sm" onClick={() => { setV(saved); setHuman(saved.human_words.join(", ")); }}>{t("Undo", "ආපස්සට")}</Button><Button size="sm" loading={busy === "save"} onClick={() => void save()}>{t("Save", "සේව් කරන්න")}</Button></div></div> : null}
      {faq ? (
        <Dialog open onOpenChange={(o) => { if (!o) setFaq(null); }} title={t("Teach Lami", "ලාමිට කියලා දෙන්න")} closeLabel={t("Close", "වහන්න")} footer={<Button loading={busy === "teach"} onClick={() => void act("teach", () => teach(faq), t("Learned!", "ඉගෙන ගත්තා!"), () => setFaq(null))}>{t("Remember this", "මතක තියාගන්න")}</Button>}>
          <div className="grid gap-4"><Field label={t("When a customer asks", "කස්ටමර් අහද්දි")}><Input value={faq.question} maxLength={300} onChange={(e) => setFaq({ ...faq, question: e.target.value })} /></Field><Field label={t("Lami answers", "ලාමිගේ උත්තරේ")} hint={t("He says it in the customer's own language.", "කස්ටමර්ගේ භාෂාවෙන්ම කියනවා.")}><Textarea rows={4} value={faq.answer} maxLength={800} onChange={(e) => setFaq({ ...faq, answer: e.target.value })} /></Field></div>
        </Dialog>
      ) : null}
    </div>
  );
}

function Section({ id, title, sub, action, children }: { id: string; title: string; sub?: string; action?: ReactNode; children: ReactNode }) {
  return <Card as="section" id={id} className={cn("grid scroll-mt-20 content-start gap-5 !p-5")}><div className="flex items-start justify-between gap-3"><div><h2 className="type-h3 text-ink">{title}</h2>{sub ? <p className="mt-0.5 type-small text-ink-muted">{sub}</p> : null}</div>{action}</div>{children}</Card>;
}
