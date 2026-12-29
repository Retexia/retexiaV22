"use client";

import { Badge, Button, cn } from "@retexia/ui";
import { ArrowRight, ArrowUp, Check, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { doStep, talk as sayTo } from "@/app/lami/manager-actions";
import type { Step } from "@/lib/lami/brain/types";
import type { Talk } from "@/lib/lami/manager";
import { FORMAT, shortDay, weekday } from "@/lib/lami/words";
import { Face } from "../face";
import { useLang, useT } from "../lang";
import { useAct } from "./bits";

const PAGES: Record<string, [string, string]> = { "/new": ["New post", "අලුත් පෝස්ට්"], "/inbox": ["Inbox", "ඉන්බොක්ස්"], "/comments": ["Comments", "කමෙන්ට්"], "/orders": ["Orders", "ඕඩර්ස්"], "/calendar": ["Playlist", "ප්ලේලිස්ට්"], "/brain": ["Lami's brain", "ලාමිගේ මොළේ"], "/reports": ["Reports", "රිපෝට්"], "/connect": ["Connections", "සම්බන්ධ කිරීම්"] };

export function AskLami({ shop, talk, products, next }: { shop: string; talk: Talk[]; products: Record<string, string>; next: { en: string; si: string } | null }) {
  const t = useT(), lang = useLang(), router = useRouter();
  const { act, busy } = useAct();
  const [text, setText] = useState("");
  const [mine, setMine] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [talk.length, mine]);

  const send = async (said: string) => {
    if (!said.trim() || busy) return;
    setMine(said.trim());
    setText("");
    if (!(await act("talk", () => sayTo(said)))) setText(said);
    setMine("");
  };
  const words = (s: Step): { title: string; body?: string; yes: string } => {
    const i = lang === "si" ? 1 : 0;
    switch (s.do) {
      case "plan_week": return { title: t("Fill the next 7 days with ideas", "ඊළඟ දවස් 7 අදහස් වලින් පුරවන්න"), yes: t("Yes, plan it", "හරි, සැලසුම් කරන්න") };
      case "add_slot": return { title: s.slot.title, body: `${weekday(s.slot.day, lang)} ${shortDay(s.slot.day, lang)} · ${FORMAT[s.slot.format][i]}${s.slot.product_id && products[s.slot.product_id] ? ` · ${products[s.slot.product_id]}` : ""}\n${s.slot.idea}`, yes: t("Add to playlist", "ප්ලේලිස්ට් එකට දාන්න") };
      case "teach": return { title: s.question, body: s.answer, yes: t("Yes, remember this", "හරි, මතක තියාගන්න") };
      case "campaign": return { title: s.name, body: `${s.offer}\n${shortDay(s.starts, lang)} – ${shortDay(s.ends, lang)}`, yes: t("Start this offer", "මේ ඕෆර් එක පටන් ගන්න") };
      case "set": {
        const what = { replies: t("Messages", "මැසේජ්"), comments: t("Comments", "කමෙන්ට්"), autopilot: t("Posts", "පෝස්ට්") }[s.key];
        const how: Record<string, string> = { off: t("Off", "ඕෆ්"), suggest: t("Suggest", "යෝජනා"), auto: t("By himself", "තනියම"), ask: t("Ask me", "මගෙන් අහන්න") };
        return { title: `${what} → ${how[s.value] ?? s.value}`, yes: t("Yes, change it", "හරි, වෙනස් කරන්න") };
      }
      default: return { title: (PAGES[s.page] ?? ["Open", "අරින්න"])[i], yes: t("Open", "අරින්න") };
    }
  };
  const ideas = [t("Plan my week", "මගේ සතිය සැලසුම් කරන්න"), t("Give me 3 funny post ideas", "හිනා යන පෝස්ට් අදහස් 3ක් දෙන්න"), ...(next ? [t(`Make an offer for ${next.en}`, `${next.si} එකට ඕෆර් එකක් හදන්න`)] : []), t("How did we do this month?", "මේ මාසේ කොහොමද?"), t("What don't you know about my shop yet?", "මගේ කඩේ ගැන තාම නොදන්න දේවල් මොනවද?")];

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-190px)] w-full max-w-3xl flex-col">
      <header className="flex items-center gap-3 border-b border-line pb-4"><Face size={44} mood={busy === "talk" ? "think" : "hi"} /><div><h1 className="type-h2 text-ink">{t("Ask Lami", "ලාමිගෙන් අහන්න")}</h1><p className="type-small text-ink-muted">{t("He knows your shop, your numbers and your playlist. He asks before he changes anything.", "එයා ඔයාගේ කඩේ, ගණන් සහ ප්ලේලිස්ට් එක දන්නවා. වෙනස් කරන්න කලින් අහනවා.")}</p></div></header>
      <div className="l-chat flex-1 gap-3 py-6" aria-live="polite">
        {!talk.length && !mine ? (
          <div className="my-auto grid justify-items-center gap-4 text-center">
            <Face size={92} mood="happy" />
            <h2 className="type-h2 text-ink">{t(`What shall we do for ${shop}?`, `${shop} එකට මොනවද කරන්නේ?`)}</h2>
            <div className="flex max-w-xl flex-wrap justify-center gap-2">{ideas.map((q) => <Button key={q} variant="secondary" size="sm" onClick={() => void send(q)}>{q}</Button>)}</div>
          </div>
        ) : null}
        {talk.map((m) => (
          <div key={m.id} className={cn("flex w-full gap-2.5", m.who === "owner" ? "justify-end" : "items-end")}>
            {m.who === "lami" ? <Face size={32} /> : null}
            <div className={cn("grid max-w-[86%] gap-2.5", m.who === "owner" && "justify-items-end")}>
              <p className={cn("l-msg !max-w-full", m.who === "owner" ? "out" : "in")}>{m.text}</p>
              {m.steps?.map((s, i) => {
                const w = words(s);
                return (
                  <div key={i} className="grid gap-3 rounded-md border border-line bg-surface-raised p-4 shadow-soft">
                    <div><p className="type-label text-ink">{w.title}</p>{w.body ? <p className="mt-1 type-body whitespace-pre-line text-ink-muted">{w.body}</p> : null}</div>
                    {s.done ? <Badge tone="success" className="justify-self-start"><Check aria-hidden size={12} strokeWidth={3} />{t("Done", "ඉවරයි")}</Badge>
                      : s.do === "open" ? <Button href={s.page} size="sm" variant="secondary" className="justify-self-start" iconAfter={<ArrowRight aria-hidden size={14} />}>{w.yes}</Button>
                        : <Button size="sm" className="justify-self-start" loading={busy === `${m.id}${i}`} disabled={Boolean(busy)} onClick={() => void act(`${m.id}${i}`, () => doStep(m.id, i), t("Done", "ඉවරයි"), () => { if (s.do === "plan_week") router.push("/calendar"); })}>{w.yes}</Button>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {mine ? <><p className="l-msg out">{mine}</p><div className="flex items-end gap-2.5"><Face size={32} mood="think" /><p className="l-msg in"><span className="l-dots" aria-label={t("Lami is thinking", "ලාමි හිතනවා")}><i /><i /><i /></span></p></div></> : null}
        <div ref={end} />
      </div>
      <form className="sticky bottom-[calc(68px+env(safe-area-inset-bottom))] flex items-end gap-2 rounded-lg border border-line-strong bg-surface-raised p-2 shadow-soft lg:bottom-4" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        <textarea
          value={text} rows={1} maxLength={1500} onChange={(e) => setText(e.target.value)} aria-label={t("Write to Lami", "ලාමිට ලියන්න")} placeholder={t("Ask or tell him anything…", "ඕන දෙයක් අහන්න, කියන්න…")}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text); } }}
          className="field-sizing-content max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-[16px] text-ink outline-none placeholder:text-ink-muted"
        />
        <button disabled={Boolean(busy) || !text.trim()} aria-label={t("Send", "යවන්න")} className="grid size-10 shrink-0 place-items-center rounded-full bg-brand text-on-brand transition-hover disabled:opacity-50 focus-visible:focus-ring">{busy === "talk" ? <LoaderCircle aria-hidden size={18} className="animate-spin" /> : <ArrowUp aria-hidden size={18} strokeWidth={2.2} />}</button>
      </form>
    </div>
  );
}
