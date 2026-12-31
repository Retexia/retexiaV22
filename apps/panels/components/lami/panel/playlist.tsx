"use client";

import { Badge, Button, Card, cn, Dialog, DropdownMenu, Input, Select, Textarea } from "@retexia/ui";
import { ConfirmDialog, LinkTabs } from "@retexia/ui/admin";
import { CalendarPlus, ChevronLeft, ChevronRight, Lightbulb, MoreHorizontal, PartyPopper, Pencil, Play, Plus, Trash2, WandSparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { designSlot, planWeek, saveSlot, skipSlot } from "@/app/lami/manager-actions";
import { FORMATS, TOPICS } from "@/lib/lami/brain/types";
import type { Slot } from "@/lib/lami/manager";
import type { Special } from "@/lib/lami/occasions";
import { designOf } from "@/lib/lami/business";
import { LOOKS } from "@/lib/lami/options";
import { FORMAT, shortDay, TOPIC, weekday } from "@/lib/lami/words";
import { Face } from "../face";
import { useLang, useT, useText } from "../lang";
import { Field, KeepFresh, Pic, useAct } from "./bits";

type S = Slot & { picture: string | null; video: boolean; working: boolean };
type Item = { id: string; name: string; price: string };
const plus = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export function Playlist({ view, from, today, days, slots, specials, products, perDay, style, openPlan }: { view: "week" | "month"; from: string; today: string; days: string[]; slots: S[]; specials: Special[]; products: Item[]; perDay: number; style: string; openPlan: boolean }) {
  const t = useT(), tx = useText(), lang = useLang(), i = lang === "si" ? 1 : 0;
  const { act, busy } = useAct();
  const [plan, setPlan] = useState(openPlan), [wish, setWish] = useState(""), [edit, setEdit] = useState<Partial<S> | null>(null);
  const month = new Date(`${from}T00:00:00Z`);
  const go = (n: number) => view === "month" ? `/calendar?view=month&from=${new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + n, 1)).toISOString().slice(0, 10)}` : `/calendar?from=${plus(from, n * 7)}`;
  const of = (d: string) => slots.filter((s) => s.day === d), day = (d: string) => specials.filter((s) => s.day === d);
  const left = slots.filter((s) => s.day >= today && s.status === "planned" && !s.post_id).length;
  return (
    <div className="grid gap-5">
      {slots.some((s) => s.working) ? <KeepFresh seconds={12} /> : null}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1"><h1 className="type-h1 text-ink">{t("Playlist", "ප්ලේලිස්ට්")}</h1><p className="type-body text-ink-muted">{left ? t(`${left} ideas are waiting for a picture.`, `අදහස් ${left}ක් පින්තූරයක් එනකන් ඉන්නවා.`) : t("Lami plans it. You move, change or say yes.", "ලාමි සැලසුම් කරනවා. ඔයා වෙනස් කරනවා, අනුමත කරනවා.")}</p></div>
        <div className="flex flex-wrap gap-2"><Button variant="secondary" icon={<Plus aria-hidden size={16} />} onClick={() => setEdit({ day: from > today ? from : today })}>{t("Add an idea", "අදහසක් දාන්න")}</Button><Button icon={<WandSparkles aria-hidden size={16} />} onClick={() => setPlan(true)}>{t("Plan my week", "සතිය සැලසුම් කරන්න")}</Button></div>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1"><Button variant="ghost" size="sm" href={go(-1)} icon={<ChevronLeft aria-hidden size={16} />} aria-label={t("Before", "කලින්")} /><p className="min-w-28 text-center type-h3 sm:min-w-40 text-ink">{view === "month" ? `${tx.month[month.getUTCMonth()]} ${month.getUTCFullYear()}` : `${shortDay(days[0]!, lang)} – ${shortDay(days[6]!, lang)}`}</p><Button variant="ghost" size="sm" href={go(1)} icon={<ChevronRight aria-hidden size={16} />} aria-label={t("After", "ඊළඟ")} />{from !== today && !(view === "month" && today.startsWith(from.slice(0, 7))) ? <Button variant="ghost" size="sm" href={view === "month" ? "/calendar?view=month" : "/calendar"}>{t("Today", "අද")}</Button> : null}</div>
        <LinkTabs label={t("View", "පෙනුම")} items={[{ href: "/calendar", label: t("Week", "සතිය"), active: view === "week" }, { href: "/calendar?view=month", label: t("Month", "මාසය"), active: view === "month" }]} />
      </div>

      {view === "week" && !slots.length && days.at(-1)! >= today ? <div className="l-hero flex flex-wrap items-center gap-x-6 gap-y-4 p-6 md:p-8"><span className="grid size-16 shrink-0 place-items-center rounded-full bg-white"><Face size={44} /></span><div className="min-w-0 flex-1 basis-64"><p className="text-[22px] leading-snug font-semibold [font-family:var(--l-head)]">{t("This week is empty. Shall I fill it?", "මේ සතිය හිස්. මම පුරවන්නද?")}</p><p className="text-[16px] text-white/90">{t("I look at your products, offers and the special days, then you choose.", "ඔයාගේ බඩු, ඕෆර්ස්, විශේෂ දවස් බලලා අදහස් දෙන්නම්. තෝරන්නේ ඔයා.")}</p></div><button type="button" onClick={() => setPlan(true)} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-[16px] font-semibold text-[#14213d] transition-transform hover:-translate-y-0.5 focus-visible:focus-ring"><WandSparkles aria-hidden size={18} />{t("Yes, plan my week", "ඔව්, සැලසුම් කරන්න")}</button></div> : null}
      {view === "week" ? (
        <ol className="grid gap-5">
          {days.map((d) => {
            const list = of(d), sp = day(d);
            return (
              <li key={d} className="grid gap-3 lg:grid-cols-[132px_minmax(0,1fr)]">
                <div className="flex items-baseline gap-2 lg:block lg:pt-3"><p className={cn("type-h3", d === today ? "text-brand" : "text-ink")}>{d === today ? t("Today", "අද") : weekday(d, lang)}</p><p className="type-small text-ink-muted">{shortDay(d, lang)}</p>{sp.map((s) => <Badge key={s.en} tone="warning" className="lg:mt-1.5 !whitespace-normal"><PartyPopper aria-hidden size={12} />{lang === "si" ? s.si : s.en}</Badge>)}</div>
                <div className={cn("grid gap-3", list.length && "md:grid-cols-2")}>
                  {list.map((s) => <SlotCard key={s.id} s={s} today={today} products={products} onEdit={() => setEdit(s)} />)}
                  {d >= today && !list.length ? <button type="button" onClick={() => setEdit({ day: d })} className="flex min-h-16 items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong type-label text-ink-muted transition-hover hover:border-brand hover:text-brand focus-visible:focus-ring"><Plus aria-hidden size={16} />{t("Empty. Add an idea", "හිස්. අදහසක් දාන්න")}</button> : null}
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <Card padded={false} className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-surface-sunk" aria-hidden>{tx.weekday.map((w, n) => <span key={n} className="py-2 text-center type-caption text-ink-muted">{w}</span>)}</div>
          <ol className="grid grid-cols-7">
            {days.map((d) => {
              const list = of(d), sp = day(d), other = d.slice(0, 7) !== from.slice(0, 7);
              return (
                <li key={d} className={cn("min-h-20 min-w-0 border-r border-b border-line p-1 sm:min-h-28 sm:p-1.5", other && "bg-surface-sunk")}>
                  <Link href={`/calendar?from=${d}`} className="flex items-center gap-1 rounded-sm focus-visible:focus-ring" aria-label={`${weekday(d, lang)} ${shortDay(d, lang)}: ${list.length}`}><span className={cn("grid size-6 place-items-center rounded-full type-caption tabular-nums", d === today ? "bg-brand text-on-brand" : "text-ink")}>{Number(d.slice(8))}</span>{sp[0] ? <span title={lang === "si" ? sp[0].si : sp[0].en} className="truncate type-caption text-warning max-sm:sr-only">{lang === "si" ? sp[0].si : sp[0].en}</span> : null}{sp[0] ? <PartyPopper aria-hidden size={12} className="text-warning sm:hidden" /> : null}</Link>
                  <div className="mt-1 grid gap-1">{list.slice(0, 2).map((s) => <Link key={s.id} href={s.post_id ? `/posts/${s.post_id}` : `/calendar?from=${d}#${s.id}`} className={cn("flex items-center gap-1 rounded-sm p-0.5 type-caption focus-visible:focus-ring", s.status === "approved" || s.status === "posted" ? "bg-success-soft text-success" : s.status === "failed" ? "bg-danger-soft text-danger" : "bg-brand-soft text-brand")}>{s.picture ? <Pic src={s.picture} className="size-6 shrink-0 rounded-[3px]" /> : <Lightbulb aria-hidden size={12} className="mx-0.5 shrink-0" />}<span className="truncate max-sm:sr-only">{s.title}</span></Link>)}{list.length > 2 ? <span className="type-caption text-ink-muted">+{list.length - 2}</span> : null}</div>
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      {plan ? (
        <Dialog open onOpenChange={(o) => { if (!o && !busy) setPlan(false); }} title={t("Plan my week", "සතිය සැලසුම් කරන්න")} closeLabel={t("Close", "වහන්න")} footer={<Button loading={busy === "plan"} icon={<WandSparkles aria-hidden size={16} />} onClick={() => void act("plan", () => planWeek(wish), t("Your week is ready.", "ඔයාගේ සතිය ලෑස්තියි."), () => { setPlan(false); setWish(""); })}>{busy === "plan" ? t("Thinking of ideas…", "අදහස් හිතනවා…") : t("Fill my empty days", "හිස් දවස් පුරවන්න")}</Button>}>
          <div className="grid gap-4">
            <div className="flex items-center gap-4"><Face size={56} mood={busy ? "think" : "hi"} /><p className="type-body text-ink">{t(`I fill the next 7 days, ${perDay} a day, with your real products, offers and special days. Only ideas: no picture is made and nothing is used from your month.`, `ඊළඟ දවස් 7 දවසට ${perDay} ගානේ පුරවනවා: ඔයාගේ ඇත්ත බඩු, ඕෆර්ස්, විශේෂ දවස් එක්ක. අදහස් විතරයි, පින්තූර හැදෙන්නේ නෑ.`)}</p></div>
            <Field label={t("Anything special this week?", "මේ සතියේ විශේෂ දෙයක් තියෙනවද?")}><Textarea rows={3} maxLength={300} value={wish} onChange={(e) => setWish(e.target.value)} placeholder={t("Example: more posts about the blender, something funny on Sunday", "උදා: බ්ලෙන්ඩර් එක ගැන වැඩිපුර, ඉරිදට හිනා යන එකක්")} /></Field>
          </div>
        </Dialog>
      ) : null}
      {edit ? <SlotDialog s={edit} products={products} style={style} today={today} onClose={() => setEdit(null)} labels={{ i }} /> : null}
    </div>
  );
}

function SlotCard({ s, today, products, onEdit }: { s: S; today: string; products: Item[]; onEdit: () => void }) {
  const t = useT(), lang = useLang(), i = lang === "si" ? 1 : 0, router = useRouter();
  const { act, busy } = useAct();
  const [sure, setSure] = useState(false);
  const product = products.find((p) => p.id === s.product_id), old = s.day < today;
  const state = s.working ? <Badge tone="brand">{t("Lami is drawing", "ලාමි අඳිනවා")}</Badge> : s.status === "approved" ? <Badge tone="success">{t("Approved", "අනුමතයි")}</Badge> : s.status === "posted" ? <Badge tone="success">{t("Posted", "පෝස්ට් කළා")}</Badge> : s.status === "failed" ? <Badge tone="danger">{t("Didn't go out", "ගියේ නෑ")}</Badge> : s.picture ? <Badge tone="warning">{t("Needs your yes", "අවසරය ඕන")}</Badge> : <Badge>{t("Idea", "අදහස")}</Badge>;
  const src = s.picture ?? (s.product_id ? `/media/product/${s.product_id}?w=400` : null);
  return (
    <Card as="article" id={s.id} padded={false} className="flex min-w-0 gap-3 p-3 target:ring-2 target:ring-brand">
      <Link href={s.post_id ? `/posts/${s.post_id}` : `/new${s.product_id ? `?product=${s.product_id}` : ""}`} className="relative block w-24 shrink-0 self-start overflow-hidden rounded-md focus-visible:focus-ring" tabIndex={-1} aria-hidden>
        {src ? <Pic src={src} ratio={s.format === "post" ? "4 / 5" : "9 / 16"} contain={!s.picture} className={cn("w-full", !s.picture && "opacity-80")} /> : <span className="grid aspect-[4/5] place-items-center bg-surface-sunk text-ink-muted"><Lightbulb size={22} /></span>}
        {s.video ? <span className="absolute right-1.5 bottom-1.5 grid size-7 place-items-center rounded-full bg-white text-[#1d4fbe]"><Play size={12} fill="currentColor" /></span> : null}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start gap-2"><p className="min-w-0 flex-1 type-caption text-ink-muted">{s.time} · {FORMAT[s.format][i]} · {TOPIC[s.topic][i]}</p>
          {["planned", "approved", "failed"].includes(s.status) ? <DropdownMenu align="end" triggerLabel={t("More", "තව")} triggerClassName="-mt-1 -mr-1 inline-grid size-8 place-items-center rounded-full text-ink-muted hover:bg-surface-sunk hover:text-ink focus-visible:focus-ring" trigger={<MoreHorizontal aria-hidden size={16} />} items={[{ type: "button", label: t("Change", "වෙනස් කරන්න"), icon: <Pencil aria-hidden size={16} className="mt-0.5 text-ink-muted" />, onSelect: onEdit }, { type: "button", label: t("Take out", "අයින් කරන්න"), icon: <Trash2 aria-hidden size={16} className="mt-0.5 text-ink-muted" />, onSelect: () => setSure(true) }]} /> : null}
        </div>
        <p className="type-label text-ink">{s.title}</p>
        {s.picture ? null : <p className="line-clamp-3 type-small text-ink-muted">{s.idea || product?.name}</p>}
        {s.why && !s.picture ? <p className="flex items-start gap-1.5 type-small text-brand"><Lightbulb aria-hidden size={13} className="mt-0.5 shrink-0" />{s.why}</p> : null}
        {s.problem ? <p className="type-small text-danger">{s.problem}</p> : null}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">{state}
          {s.post_id ? <Button size="sm" variant="secondary" href={`/posts/${s.post_id}`}>{s.picture && s.status === "planned" ? t("Look", "බලන්න") : t("Open", "අරින්න")}</Button>
            : !old && s.status === "planned" ? <Button size="sm" loading={busy === "draw"} disabled={!s.product_id} icon={<WandSparkles aria-hidden size={14} />} onClick={() => void act("draw", () => designSlot(s.id), undefined, (r) => router.push(`/posts/${r.post}`))}>{t("Make it", "හදන්න")}</Button> : null}
        </div>
      </div>
      <ConfirmDialog open={sure} onOpenChange={setSure} title={t("Take this out of your playlist?", "මේක ප්ලේලිස්ට් එකෙන් අයින් කරනවද?")} description={s.picture ? t("The finished picture stays in All posts.", "හදපු පින්තූරේ 'ඔක්කොම පෝස්ට්' එකේ තියෙනවා.") : s.title} confirmLabel={t("Take out", "අයින් කරන්න")} onConfirm={async () => { await act("skip", () => skipSlot(s.id)); setSure(false); }} />
    </Card>
  );
}

const lookName = (tx: ReturnType<typeof useText>, i: 0 | 1, x: (typeof LOOKS)[number]) => { const d = designOf(x.value); return d ? (i ? d.si : d.en) : tx.style[x.key as keyof typeof tx.style]; };
function SlotDialog({ s, products, style, today, onClose, labels: { i } }: { s: Partial<S>; products: Item[]; style: string; today: string; onClose: () => void; labels: { i: 0 | 1 } }) {
  const t = useT(), tx = useText();
  const { act, busy } = useAct();
  const [v, setV] = useState({ day: s.day ?? today, time: s.time ?? "18:30", format: s.format ?? "post", topic: s.topic ?? "product", title: s.title ?? "", idea: s.idea ?? "", product_id: s.product_id ?? (products.length === 1 ? products[0]!.id : ""), style: s.style ?? style, language: s.language ?? "" });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} title={s.id ? t("Change this post", "මේ පෝස්ට් එක වෙනස් කරන්න") : t("Add an idea", "අදහසක් දාන්න")} closeLabel={t("Close", "වහන්න")} footer={<Button loading={busy === "slot"} icon={<CalendarPlus aria-hidden size={16} />} onClick={() => void act("slot", () => saveSlot({ ...v, ...(s.id ? { id: s.id } : {}), product_id: v.product_id || null, language: v.language || null }), t("Saved", "සේව් වුණා"), onClose)}>{t("Save", "සේව් කරන්න")}</Button>}>
      <div className="grid gap-4">
        <Field label={t("Title", "මාතෘකාව")}><Input value={v.title} maxLength={120} onChange={set("title")} placeholder={t("Sunday kitchen joke", "ඉරිදා කුස්සියේ විහිළුවක්")} /></Field>
        <Field label={t("Idea", "අදහස")}><Textarea rows={3} value={v.idea} maxLength={600} onChange={set("idea")} placeholder={t("What should people see and feel?", "මිනිස්සු දකින්න ඕන මොනවද?")} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("Day", "දවස")}><Input type="date" min={today} value={v.day} onChange={set("day")} /></Field>
          <Field label={t("Time", "වෙලාව")}><Input type="time" value={v.time} onChange={set("time")} /></Field>
          <Field label={t("Product", "බඩුව")}><Select value={v.product_id} onChange={set("product_id")} placeholder={t("None", "නෑ")} options={products.map((p) => ({ value: p.id, label: p.name }))} /></Field>
          <Field label={t("Kind", "වර්ගය")}><Select placeholder={null} value={v.format} onChange={set("format")} options={FORMATS.map((f) => ({ value: f, label: FORMAT[f][i] }))} /></Field>
          <Field label={t("About", "මොකක් ගැනද")}><Select placeholder={null} value={v.topic} onChange={set("topic")} options={TOPICS.map((x) => ({ value: x, label: TOPIC[x][i] }))} /></Field>
          <Field label={t("Style", "පෙනුම")}><Select placeholder={null} value={v.style} onChange={set("style")} options={LOOKS.map((x) => ({ value: x.value, label: lookName(tx, i, x) }))} /></Field>
        </div>
      </div>
    </Dialog>
  );
}
