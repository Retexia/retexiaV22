"use client";

import { Badge, Button, Card, Dialog, Input, Textarea } from "@retexia/ui";
import { PartyPopper, Plus, Tag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addCampaign, planWeek, stopCampaign } from "@/app/lami/manager-actions";
import type { Campaign } from "@/lib/lami/manager";
import type { Special } from "@/lib/lami/occasions";
import { shortDay, weekday } from "@/lib/lami/words";
import { useLang, useT } from "../lang";
import { Field, useAct } from "./bits";

export function OffersView({ today, list, days }: { today: string; list: Campaign[]; days: Special[] }) {
  const t = useT(), lang = useLang(), router = useRouter();
  const { act, busy } = useAct();
  const [form, setForm] = useState<{ name: string; occasion: string | null; offer: string; starts: string; ends: string } | null>(null);
  const live = list.filter((c) => c.active && c.ends >= today), old = list.filter((c) => !c.active || c.ends < today);
  const before = (day: string, n: number) => { const d = new Date(Date.parse(`${day}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10); return d < today ? today : d; };
  const away = (day: string) => Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);
  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4"><div className="grid gap-1"><h1 className="type-h1 text-ink">{t("Offers and special days", "ඕෆර්ස් සහ විශේෂ දවස්")}</h1><p className="type-body text-ink-muted">{t("Lami uses a running offer in posts, comments and chats. He never invents one.", "දුවන ඕෆර් එකක් ලාමි පෝස්ට්, කමෙන්ට්, චැට් වල කියනවා. තනියම ඕෆර් හදන්නේ නෑ.")}</p></div><Button icon={<Plus aria-hidden size={16} />} onClick={() => setForm({ name: "", occasion: null, offer: "", starts: today, ends: today })}>{t("New offer", "අලුත් ඕෆර් එකක්")}</Button></header>
      <section className="grid gap-3">
        <h2 className="type-h3 text-ink">{t("Your offers", "ඔයාගේ ඕෆර්ස්")}</h2>
        {live.length ? <div className="grid gap-3 md:grid-cols-2">{live.map((c) => <Card as="article" key={c.id} className="grid gap-3 !p-5"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Tag aria-hidden size={18} /></span><div className="min-w-0 flex-1"><p className="type-h3 text-ink">{c.name}</p><p className="type-body text-ink">{c.offer}</p><p className="mt-1 type-small text-ink-muted">{shortDay(c.starts, lang)} – {shortDay(c.ends, lang)}</p></div><Badge tone={c.starts <= today ? "success" : "brand"}>{c.starts <= today ? t("Running", "දුවනවා") : t("Coming", "එන්න තියෙනවා")}</Badge></div><Button size="sm" variant="ghost" className="justify-self-start" loading={busy === c.id} onClick={() => void act(c.id, () => stopCampaign(c.id), t("Stopped. Lami won't say it any more.", "නැවැත්තුවා. ලාමි ආයෙත් කියන්නේ නෑ."))}>{t("Stop", "නවත්තන්න")}</Button></Card>)}</div>
          : <Card className="!p-5"><p className="type-body text-ink-muted">{t("No offer is running. Lami tells customers your normal price.", "දැන් ඕෆර් එකක් නෑ. ලාමි කියන්නේ සාමාන්‍ය මිල.")}</p></Card>}
      </section>
      <section className="grid gap-3">
        <h2 className="flex items-center gap-2 type-h3 text-ink"><PartyPopper aria-hidden size={18} className="text-brand" />{t("Special days coming up", "ළඟ එන විශේෂ දවස්")}</h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {days.map((d) => (
            <Card as="li" key={d.day + d.en} className="flex flex-col gap-2 !p-5">
              <p className="flex items-center justify-between gap-2 type-small text-ink-muted"><span>{weekday(d.day, lang)} {shortDay(d.day, lang)}</span><span>{away(d.day) === 0 ? t("today", "අද") : t(`in ${away(d.day)} days`, `තව දවස් ${away(d.day)}`)}</span></p>
              <p className="type-h3 text-ink">{lang === "si" ? d.si : d.en}</p>
              <p className="flex-1 type-body text-ink-muted">{lang === "si" ? d.tip.si : d.tip.en}</p>
              {d.sure ? null : <p className="type-small text-warning">{t("Estimated date. It may change.", "ආසන්න දිනයක්. වෙනස් වෙන්න පුළුවන්.")}</p>}
              <div className="mt-1 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" loading={busy === d.day} onClick={() => void act(d.day, () => planWeek(`${d.en} is on ${d.day}. Make ideas that fit it.`), t("Ideas are in your playlist.", "අදහස් ප්ලේලිස්ට් එකේ."), () => router.push("/calendar"))}>{t("Give me ideas", "අදහස් දෙන්න")}</Button>
                {d.quiet ? null : <Button size="sm" variant="ghost" onClick={() => setForm({ name: lang === "si" ? d.si : d.en, occasion: d.en, offer: "", starts: before(d.day, 7), ends: d.day })}>{t("Add an offer", "ඕෆර් එකක්")}</Button>}
              </div>
            </Card>
          ))}
        </ul>
      </section>
      {old.length ? <section className="grid gap-2"><h2 className="type-h3 text-ink">{t("Finished", "ඉවරයි")}</h2><ul className="grid gap-1 type-body text-ink-muted">{old.slice(0, 20).map((c) => <li key={c.id}>{c.name}: {c.offer} · {shortDay(c.starts, lang)} – {shortDay(c.ends, lang)}</li>)}</ul></section> : null}
      {form ? (
        <Dialog open onOpenChange={(o) => { if (!o) setForm(null); }} title={t("New offer", "අලුත් ඕෆර් එකක්")} closeLabel={t("Close", "වහන්න")} footer={<Button loading={busy === "offer"} onClick={() => void act("offer", () => addCampaign(form), t("Lami knows about it.", "ලාමි දන්නවා."), () => setForm(null))}>{t("Start the offer", "ඕෆර් එක පටන් ගන්න")}</Button>}>
          <div className="grid gap-4">
            <Field label={t("Name", "නම")}><Input value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("New Year sale", "අවුරුදු සේල් එක")} /></Field>
            <Field label={t("The exact offer", "හරියටම ඕෆර් එක")} hint={t("Lami repeats these words. Write the real price or gift.", "ලාමි මේ වචනම කියනවා. ඇත්ත මිල හරි තෑග්ග ලියන්න.")}><Textarea rows={3} maxLength={300} value={form.offer} onChange={(e) => setForm({ ...form, offer: e.target.value })} placeholder={t("Buy 2 cactus toys, get free delivery", "කැක්ටස් 2ක් ගත්තොත් ඩිලිවරි නොමිලේ")} /></Field>
            <div className="grid grid-cols-2 gap-4"><Field label={t("First day", "පළවෙනි දවස")}><Input type="date" value={form.starts} onChange={(e) => setForm({ ...form, starts: e.target.value })} /></Field><Field label={t("Last day", "අන්තිම දවස")}><Input type="date" min={form.starts} value={form.ends} onChange={(e) => setForm({ ...form, ends: e.target.value })} /></Field></div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
