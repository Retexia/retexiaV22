"use client";

import { Badge, Button, Card, Input, Switch, Textarea } from "@retexia/ui";
import { LinkTabs } from "@retexia/ui/admin";
import { EyeOff, FlaskConical, Lock, Send, X } from "lucide-react";
import { useState } from "react";
import { actOnComment, practiceComment, saveBrain } from "@/app/lami/manager-actions";
import { WHY } from "@/lib/lami/brain/guard";
import type { Brain } from "@/lib/lami/brain/types";
import type { Comment } from "@/lib/lami/manager";
import { when } from "@/lib/lami/words";
import { useLang, useT } from "../lang";
import { Face2, Field, KeepFresh, Modes, useAct } from "./bits";

const MOOD = { good: ["Happy", "සතුටුයි", "success"], question: ["Question", "ප්‍රශ්නයක්", "brand"], neutral: ["Neutral", "සාමාන්‍යයි", "neutral"], bad: ["Unhappy", "අසතුටුයි", "warning"], spam: ["Spam or rule", "ස්පෑම් / රීතිය", "danger"] } as const;
const RULE: Record<string, [string, string]> = { phone: ["It had a phone number", "ෆෝන් නම්බර් එකක් තිබුණා"], link: ["It had a link", "ලින්ක් එකක් තිබුණා"], word: ["It had a word you block", "ඔයා බ්ලොක් කරපු වචනයක් තිබුණා"] };

export function CommentsView({ list, show, connected, brain, counts }: { list: Comment[]; show: string; connected: boolean; brain: Pick<Brain, "comments" | "comment_rules">; counts: { waiting: number; practice: number } }) {
  const t = useT();
  return (
    <div className="grid gap-5">
      <KeepFresh seconds={12} />
      <header className="grid gap-1"><h1 className="type-h1 text-ink">{t("Comments", "කමෙන්ට්")}</h1><p className="type-body text-ink-muted">{t("Lami answers in public, sends the price in private, and hides spam.", "ලාමි පොදුවේ උත්තර දෙනවා, මිල පෞද්ගලිකව යවනවා, ස්පෑම් හංගනවා.")}</p></header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-4">
          <LinkTabs label={t("Which comments", "මොන කමෙන්ට්ද")} items={[{ href: "/comments?show=waiting", label: t("Waiting", "බලාගෙන ඉන්නවා"), active: show === "waiting", count: counts.waiting || null }, { href: "/comments?show=done", label: t("Done", "ඉවරයි"), active: show === "done" }, { href: "/comments?show=practice", label: t("Practice", "පුහුණු"), active: show === "practice", count: counts.practice || null }]} />
          {list.length ? list.map((c) => <One key={`${c.id}${c.action}${c.reply}`} c={c} />) : (
            <Card className="grid justify-items-start gap-3 !p-6"><p className="type-h3 text-ink">{show === "waiting" ? t("No comments are waiting.", "බලාගෙන ඉන්න කමෙන්ට් නෑ.") : t("Nothing here yet.", "තාම මුකුත් නෑ.")}</p>{!connected && show !== "practice" ? <p className="type-body text-ink-muted">{t("Your page isn't connected yet. Real comments start after Meta's approval. Try one on the right to see what Lami does.", "ඔයාගේ පේජ් එක තාම සම්බන්ධ කරලා නෑ. ඇත්ත කමෙන්ට් එන්නේ Meta අනුමැතියෙන් පස්සේ. එකක් ටෙස්ට් කරලා බලන්න.")}</p> : null}</Card>
          )}
        </div>
        <aside className="grid gap-6"><Practice /><Rules brain={brain} /></aside>
      </div>
    </div>
  );
}

function One({ c }: { c: Comment }) {
  const t = useT(), lang = useLang(), i = lang === "si" ? 1 : 0;
  const { act, busy } = useAct();
  const [reply, setReply] = useState(c.reply), [priv, setPriv] = useState(c.private_text);
  const waits = ["waiting", "suggested", "needs_you"].includes(c.action), hide = c.mood === "spam";
  const go = (what: "reply" | "hide" | "nothing") => void act(what, () => actOnComment({ id: c.id, what, reply, private_text: priv }), what === "reply" ? t("Answered", "උත්තර දුන්නා") : what === "hide" ? t("Hidden", "හැංගුවා") : undefined);
  const mood = c.mood ? MOOD[c.mood] : null;
  const key = c.reason.split(":")[0]!, why = c.reason ? (c.mood === "spam" ? RULE[key]?.[i] : WHY[key]?.[lang]) ?? c.reason : "";
  return (
    <Card as="article" className="grid gap-4 !p-5">
      <div className="flex gap-3">
        <Face2 name={c.author || "?"} channel={c.channel} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 type-label text-ink">{c.practice ? t("Practice customer", "පුහුණු කස්ටමර්") : c.author || t("Someone", "කෙනෙක්")}{mood ? <Badge tone={mood[2]}>{mood[i]}</Badge> : null}<span className="type-small text-ink-muted tabular-nums">{when(c.at, lang)}</span></p>
          <p className="mt-1 type-body-lg break-words text-ink">{c.text}</p>
          {c.post_text ? <p className="mt-1 line-clamp-1 type-small text-ink-muted">{t("On:", "පෝස්ට් එක:")} {c.post_text}</p> : null}
        </div>
      </div>
      {why ? <p className="type-small text-ink-muted">{why}</p> : null}
      {c.problem ? <p className="type-small text-danger">{c.problem}</p> : null}
      {waits ? (
        <div className="grid gap-3 rounded-md bg-brand-soft p-4">
          {hide ? <p className="type-body text-ink">{t("Lami wants to hide this one. The writer and their friends still see it, nobody else does.", "ලාමිට මේක හංගන්න ඕන. ලියපු කෙනාටයි එයාගේ යාළුවන්ටයි විතරක් පේනවා.")}</p> : (
            <>
              <Field label={t("Public answer", "පොදු උත්තරේ")}><Textarea rows={2} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} /></Field>
              <Field label={<span className="inline-flex items-center gap-1.5"><Lock aria-hidden size={13} />{t("Private message", "පෞද්ගලික මැසේජ් එක")}</span>} hint={t("Leave empty to send only the public answer.", "හිස්ව තිබ්බොත් යන්නේ පොදු උත්තරේ විතරයි.")}><Textarea rows={2} maxLength={1000} value={priv} onChange={(e) => setPriv(e.target.value)} /></Field>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {hide ? null : <Button size="sm" loading={busy === "reply"} disabled={!reply.trim()} icon={<Send aria-hidden size={14} />} onClick={() => go("reply")}>{t("Answer", "උත්තර දෙන්න")}</Button>}
            <Button size="sm" variant={hide ? "primary" : "secondary"} loading={busy === "hide"} icon={<EyeOff aria-hidden size={14} />} onClick={() => go("hide")}>{t("Hide", "හංගන්න")}</Button>
            <Button size="sm" variant="ghost" loading={busy === "nothing"} icon={<X aria-hidden size={14} />} onClick={() => go("nothing")}>{t("Leave it", "එහෙම තියන්න")}</Button>
          </div>
        </div>
      ) : c.action === "replied" ? (
        <div className="grid gap-2 border-l-2 border-brand pl-4 type-body text-ink"><p><span className="type-small text-ink-muted">{t("Public answer", "පොදු උත්තරේ")}</span><br />{c.reply}</p>{c.private_text ? <p><span className="inline-flex items-center gap-1 type-small text-ink-muted"><Lock aria-hidden size={12} />{t("Private message", "පෞද්ගලික මැසේජ් එක")}</span><br />{c.private_text}</p> : null}</div>
      ) : <Badge className="justify-self-start">{c.action === "hidden" ? <><EyeOff aria-hidden size={12} />{t("Hidden", "හැංගුවා")}</> : t("Left as it is", "එහෙම තිබ්බා")}</Badge>}
    </Card>
  );
}

function Practice() {
  const t = useT();
  const { act, busy } = useAct();
  const [v, setV] = useState({ text: "", post: "" });
  const tries = [t("How much?", "කීයද?"), "Price eka kiyanna", t("Loved it, thank you!", "මාරයි, ස්තූතියි!"), "Call me 0712345678 for cheap price"];
  const go = (text: string) => void act("try", () => practiceComment({ channel: "facebook", text, post: v.post }), undefined, () => { setV((x) => ({ ...x, text: "" })); window.history.replaceState(null, "", "/comments?show=practice"); });
  return (
    <Card as="section" className="grid gap-4 !p-5">
      <h2 className="flex items-center gap-2 type-h3 text-ink"><FlaskConical aria-hidden size={18} className="text-brand" />{t("Try a comment", "කමෙන්ට් එකක් ටෙස්ට් කරන්න")}</h2>
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (v.text.trim()) go(v.text); }}>
        <Field label={t("Which post is it on?", "මොන පෝස්ට් එකටද?")}><Input value={v.post} maxLength={600} onChange={(e) => setV((x) => ({ ...x, post: e.target.value }))} placeholder={t("Dancing cactus Rs 1,700", "නටන කැක්ටස් රු. 1,700")} /></Field>
        <Field label={t("The comment", "කමෙන්ට් එක")}><Textarea rows={2} value={v.text} maxLength={1000} onChange={(e) => setV((x) => ({ ...x, text: e.target.value }))} /></Field>
        <div className="flex flex-wrap gap-1.5">{tries.map((x) => <button key={x} type="button" disabled={Boolean(busy)} onClick={() => setV((y) => ({ ...y, text: x }))} className="min-h-8 rounded-full border border-line px-3 type-small text-ink transition-hover hover:border-brand focus-visible:focus-ring">{x}</button>)}</div>
        <Button type="submit" loading={busy === "try"} disabled={!v.text.trim()}>{busy === "try" ? t("Lami is reading…", "ලාමි කියවනවා…") : t("Show me what Lami does", "ලාමි කරන දේ බලන්න")}</Button>
      </form>
    </Card>
  );
}

function Rules({ brain }: { brain: Pick<Brain, "comments" | "comment_rules"> }) {
  const t = useT();
  const { act, busy } = useAct();
  const [mode, setMode] = useState<string>(brain.comments), [r, setR] = useState(brain.comment_rules), [words, setWords] = useState(brain.comment_rules.hide_words.join(", "));
  const save = (next = r, m = mode) => act("rules", () => saveBrain({ comments: m, comment_rules: { ...next, hide_words: words.split(",") } }), t("Saved", "සේව් වුණා"));
  const flip = (k: "hide_phones" | "hide_links" | "hide_rude" | "private") => (on: boolean) => { const next = { ...r, [k]: on }; setR(next); void save(next); };
  return (
    <Card as="section" className="grid gap-4 !p-5">
      <h2 className="type-h3 text-ink">{t("Your rules", "ඔයාගේ රීති")}</h2>
      <Modes label={t("Comments", "කමෙන්ට්")} value={mode} onChange={(m) => { setMode(m); void save(r, m); }} disabled={busy === "rules"} options={[{ value: "off", label: t("Off", "ඕෆ්") }, { value: "suggest", label: t("Suggest", "යෝජනා") }, { value: "auto", label: t("By himself", "තනියම") }]} />
      <Switch checked={r.private} onCheckedChange={flip("private")} label={t("Send the price in private too", "මිල පෞද්ගලිකවත් යවන්න")} />
      <Switch checked={r.hide_phones} onCheckedChange={flip("hide_phones")} label={t("Hide comments with phone numbers", "ෆෝන් නම්බර් තියෙන කමෙන්ට් හංගන්න")} description={t("Keeps other sellers away from your customers.", "වෙන අය ඔයාගේ කස්ටමර්ස්ලා ගන්න එක නවත්තනවා.")} />
      <Switch checked={r.hide_links} onCheckedChange={flip("hide_links")} label={t("Hide comments with links", "ලින්ක් තියෙන කමෙන්ට් හංගන්න")} />
      <Switch checked={r.hide_rude} onCheckedChange={flip("hide_rude")} label={t("Hide rude comments", "නරක කමෙන්ට් හංගන්න")} />
      <Field label={t("Also hide comments with these words", "මේ වචන තියෙන කමෙන්ටුත් හංගන්න")} hint={t("Split with commas.", "කොමා වලින් වෙන් කරන්න.")}><Input value={words} onChange={(e) => setWords(e.target.value)} /></Field>
      <Field label={t("First comment under every new post", "හැම අලුත් පෝස්ට් එකකම පළවෙනි කමෙන්ට් එක")} hint={t("Example: Order by message. Delivery all over the island.", "උදා: ඕඩර් කරන්න මැසේජ් එකක් දාන්න. දිවයින පුරාම ඩිලිවරි.")}><Textarea rows={2} maxLength={300} value={r.first_comment} onChange={(e) => setR({ ...r, first_comment: e.target.value })} /></Field>
      <Button variant="secondary" size="sm" className="justify-self-start" loading={busy === "rules"} onClick={() => void save()}>{t("Save rules", "රීති සේව් කරන්න")}</Button>
    </Card>
  );
}
