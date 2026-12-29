"use client";

import { Badge, Button, Card, cn, Dialog, Input, Textarea } from "@retexia/ui";
import { LinkTabs } from "@retexia/ui/admin";
import { ArrowLeft, Check, Hand, NotebookPen, Pencil, Send, ShoppingBag, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { savePerson, sendReply, setChat, writeReply } from "@/app/lami/manager-actions";
import { WHY } from "@/lib/lami/brain/guard";
import type { Chat, Message, Order, Person } from "@/lib/lami/manager";
import { CHANNEL, INTENT, ORDER, SPEAKS, when } from "@/lib/lami/words";
import { Face } from "../face";
import { useLang, useT } from "../lang";
import { Face2, Field, Heat, KeepFresh, useAct } from "./bits";
import { OrderDialog } from "./order-dialog";

export type Row = Chat & { lami_people: Person };
type Item = { id: string; name: string; price: string };
const nameOf = (p: Person | null, t: (a: string, b: string) => string) => p?.name || p?.phone || t("Customer", "කස්ටමර්");

export function InboxView({ asked, list, show, counts, open, messages, orders, person, products, connected, replies }: { asked: boolean; list: Row[]; show: string; counts: { needs_you: number; hot: number; practice: number }; open: Row | null; messages: Message[]; orders: Order[]; person: Person | null; products: Item[]; connected: boolean; replies: string }) {
  const t = useT(), lang = useLang(), router = useRouter(), first = !asked && open ? open.id : "";
  // On a computer the first chat opens by itself, with its own address, so it can't be swapped while somebody types.
  useEffect(() => { if (first && window.matchMedia("(min-width: 64rem)").matches) router.replace(`/inbox?show=${show}&chat=${first}`, { scroll: false }); }, [first, show, router]);
  const tab = (value: string, label: string, count?: number) => ({ href: value === "all" ? "/inbox?show=all" : `/inbox?show=${value}`, label, active: show === value, count: count || null });
  return (
    <div className="grid gap-4">
      <KeepFresh seconds={8} />
      <header className={cn("grid gap-1", asked && "max-lg:hidden")}>
        <h1 className="type-h1 text-ink">{t("Inbox", "ඉන්බොක්ස්")}</h1>
        <p className="type-body text-ink-muted">{t("WhatsApp, Messenger and Instagram in one place. Lami writes, you decide.", "WhatsApp, Messenger, Instagram එකම තැන. ලාමි ලියනවා, ඔයා තීරණය කරනවා.")}</p>
      </header>
      <LinkTabs label={t("Which chats", "මොන චැට්ද")} className={cn(asked && "max-lg:hidden")} items={[tab("all", t("Open", "විවෘත")), tab("needs_you", t("Needs you", "ඔයා ඕන"), counts.needs_you), tab("hot", t("Ready to buy", "ගන්න සූදානම්"), counts.hot), tab("done", t("Done", "ඉවරයි")), tab("practice", t("Practice", "පුහුණු"), counts.practice)]} />
      <Card padded={false} className="grid overflow-hidden lg:h-[calc(100dvh-250px)] lg:min-h-[520px] lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className={cn("min-h-0 overflow-y-auto border-line lg:border-r", asked && "max-lg:hidden")}>
          {list.length ? (
            <ul>
              {list.map((c) => (
                <li key={c.id}>
                  <Link href={`/inbox?show=${show}&chat=${c.id}`} aria-current={asked && open?.id === c.id ? "true" : undefined} className={cn("flex gap-3 border-b border-line px-4 py-3 transition-hover focus-visible:focus-ring", asked && open?.id === c.id ? "bg-brand-soft" : "hover:bg-surface-sunk")}>
                    <Face2 name={nameOf(c.lami_people, t)} channel={c.channel} size={42} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2"><span className={cn("min-w-0 flex-1 truncate type-label text-ink", c.unread > 0 && "font-semibold")}>{nameOf(c.lami_people, t)}</span><span className="type-caption text-ink-muted tabular-nums">{when(c.last_at, lang)}</span></span>
                      <span className="block truncate type-small text-ink-muted">{c.last_from === "lami" ? "Lami: " : c.last_from === "owner" ? t("You: ", "ඔයා: ") : ""}{c.last_text || "…"}</span>
                      <span className="mt-1 flex flex-wrap gap-1.5 empty:hidden">{c.practice ? <Badge>{t("Practice", "පුහුණු")}</Badge> : null}{c.status === "needs_you" ? <Badge tone="warning">{t("Needs you", "ඔයා ඕන")}</Badge> : c.draft ? <Badge tone="brand">{t("Answer ready", "උත්තරේ ලෑස්තියි")}</Badge> : null}<Heat value={c.heat} /></span>
                    </span>
                    {c.unread > 0 && !c.practice ? <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-semibold text-on-brand" aria-label={t(`${c.unread} new`, `අලුත් ${c.unread}`)}>{c.unread > 9 ? "9+" : c.unread}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid justify-items-start gap-3 p-5">
              <p className="type-h3 text-ink">{connected || show !== "all" ? t("No chats here.", "මෙතන චැට් නෑ.") : t("Your pages aren't connected yet.", "ඔයාගේ පේජ් තාම සම්බන්ධ කරලා නෑ.")}</p>
              {!connected && show === "all" ? <><p className="type-body text-ink-muted">{t("Real messages start after Meta's approval. Until then you can test Lami with the same inbox.", "ඇත්ත මැසේජ් එන්නේ Meta අනුමැතියෙන් පස්සේ. එතකන් මේ ඉන්බොක්ස් එකෙන්ම ලාමිව ටෙස්ට් කරන්න.")}</p><Button href="/try" size="sm">{t("Test Lami", "ලාමිව ටෙස්ට් කරන්න")}</Button></> : null}
            </div>
          )}
        </div>
        {open && person ? <div className={cn("contents", !asked && "max-lg:hidden")}><Thread chat={open} person={person} messages={messages} orders={orders} products={products} replies={replies} show={show} asked={asked} /></div> : (
          <div className="hidden content-center justify-items-center gap-4 p-8 text-center lg:grid"><Face size={84} /><p className="max-w-xs type-body text-ink-muted">{t("Choose a chat. Lami's answer is already waiting where you need it.", "චැට් එකක් තෝරන්න. ඕන තැන්වල ලාමිගේ උත්තරේ ලෑස්තියි.")}</p></div>
        )}
      </Card>
    </div>
  );
}

function Thread({ chat, person, messages, orders, products, replies, show, asked }: { asked: boolean; chat: Row; person: Person; messages: Message[]; orders: Order[]; products: Item[]; replies: string; show: string }) {
  const t = useT(), lang = useLang();
  const { act, busy } = useAct();
  const [text, setText] = useState("");
  const [edit, setEdit] = useState(false);
  const [order, setOrder] = useState(false);
  const [info, setInfo] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const late = !chat.practice && (!chat.window_until || new Date(chat.window_until) < new Date());
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [messages.length]);
  useEffect(() => { if (asked && chat.unread && !chat.practice) void setChat({ chat: chat.id, read: true }); }, [asked, chat.id, chat.unread, chat.practice]);
  const send = (from: "owner" | "lami", words: string) => act(from, () => sendReply({ chat: chat.id, text: words, from }), undefined, () => { if (from === "owner") setText(""); });
  const why = chat.why ? (WHY[chat.why]?.[lang] ?? (chat.why === "not_sent" ? t("The answer couldn't be sent.", "උත්තරේ යවන්න බැරි වුණා.") : chat.why)) : "";

  const side = (
    <div className="grid content-start gap-5 p-5">
      <div className="grid justify-items-center gap-2 text-center"><Face2 name={nameOf(person, t)} channel={chat.channel} size={64} /><p className="type-h3 text-ink">{nameOf(person, t)}</p><p className="type-small text-ink-muted">{CHANNEL[chat.channel]}{person.language ? ` · ${SPEAKS[person.language]}` : ""}</p></div>
      <section className="grid gap-2 rounded-md bg-brand-soft p-4">
        <p className="flex items-center gap-2 type-label text-brand"><Sparkles aria-hidden size={14} />{t("What Lami sees", "ලාමි දකින දේ")}</p>
        {chat.intent ? <p className="type-body text-ink">{INTENT[chat.intent]?.[lang === "si" ? 1 : 0]}</p> : null}
        <span className="flex items-center gap-2 type-small text-ink-muted"><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-raised" aria-hidden><span className="block h-full rounded-full bg-brand" style={{ width: `${chat.heat}%` }} /></span>{t(`${chat.heat}% ready to buy`, `ගන්න ඉඩ ${chat.heat}%`)}</span>
        {chat.memo ? <p className="type-small text-ink">{chat.memo}</p> : null}
      </section>
      <dl className="grid gap-3 type-body">
        {([[t("Phone", "ෆෝන්"), person.phone], [t("Address", "ලිපිනය"), person.address], [t("Your note", "ඔයාගේ සටහන"), person.note]] as const).map(([k, v]) => <div key={k}><dt className="type-small text-ink-muted">{k}</dt><dd className="break-words text-ink">{v || "–"}</dd></div>)}
        {person.tags.length ? <div className="flex flex-wrap gap-1.5">{person.tags.map((x) => <Badge key={x}>{x}</Badge>)}</div> : null}
      </dl>
      <div className="grid gap-2"><Button variant="secondary" size="sm" icon={<Pencil aria-hidden size={14} />} onClick={() => setEdit(true)}>{t("Edit customer", "කස්ටමර් වෙනස් කරන්න")}</Button><Button variant="secondary" size="sm" icon={<ShoppingBag aria-hidden size={14} />} onClick={() => setOrder(true)}>{t("Add an order", "ඕඩර් එකක් දාන්න")}</Button></div>
      {orders.length ? <section className="grid gap-2"><h3 className="type-label text-ink">{t("Orders", "ඕඩර්ස්")}</h3>{orders.map((o) => <Link key={o.id} href="/orders" className="flex items-center justify-between gap-2 rounded-md border border-line p-3 type-small focus-visible:focus-ring"><span className="min-w-0"><span className="block text-ink">#{o.number} · {o.qty} × {o.product_name}</span><span className="text-ink-muted">{when(o.created_at, lang)}</span></span><Badge tone={o.status === "delivered" ? "success" : o.status === "cancelled" ? "danger" : "brand"}>{ORDER[o.status][lang === "si" ? 1 : 0]}</Badge></Link>)}</section> : null}
    </div>
  );

  return (
    <div className="grid min-h-0 max-lg:h-[calc(100dvh-172px)] xl:grid-cols-[minmax(0,1fr)_290px]">
      <div className="flex min-h-0 min-w-0 flex-col">
        <div className="flex items-center gap-3 border-b border-line px-3 py-2.5 sm:px-4">
          <Link href={`/inbox?show=${show}`} className="grid size-9 place-items-center rounded-full hover:bg-surface-sunk focus-visible:focus-ring lg:hidden" aria-label={t("Back to chats", "චැට් වලට")}><ArrowLeft aria-hidden size={18} /></Link>
          <button type="button" onClick={() => setInfo(true)} className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left focus-visible:focus-ring xl:pointer-events-none"><Face2 name={nameOf(person, t)} channel={chat.channel} size={36} /><span className="min-w-0"><span className="block truncate type-label text-ink">{nameOf(person, t)}</span><span className="block truncate type-small text-ink-muted">{chat.paused ? t("You're answering here", "මෙතන උත්තර දෙන්නේ ඔයා") : replies === "auto" || chat.practice ? t("Lami is answering", "ලාමි උත්තර දෙනවා") : replies === "suggest" ? t("Lami suggests", "ලාමි යෝජනා කරනවා") : t("Lami is off", "ලාමි ඕෆ්")}</span></span></button>
          <Button size="sm" variant="secondary" loading={busy === "pause"} icon={chat.paused ? <Sparkles aria-hidden size={14} /> : <Hand aria-hidden size={14} />} onClick={() => void act("pause", () => setChat({ chat: chat.id, paused: !chat.paused }))}>{chat.paused ? t("Give to Lami", "ලාමිට දෙන්න") : t("I'll take it", "මම බලන්නම්")}</Button>
          <Button size="sm" variant="ghost" loading={busy === "done"} icon={<Check aria-hidden size={14} />} onClick={() => void act("done", () => setChat({ chat: chat.id, status: chat.status === "done" ? "open" : "done" }))}><span className="max-sm:sr-only">{chat.status === "done" ? t("Open again", "ආයෙත් අරින්න") : t("Done", "ඉවරයි")}</span></Button>
        </div>
        {why ? <p className="flex items-center gap-2 bg-warning-soft px-4 py-2 type-small text-ink"><Hand aria-hidden size={14} className="shrink-0 text-warning" />{why}</p> : null}
        <div ref={box} className="l-chat min-h-0 flex-1 overflow-y-auto bg-surface px-4 py-5" tabIndex={0} role="log" aria-label={t("Messages", "මැසේජ්")}>
          {messages.map((m) => m.who === "note" ? <p key={m.id} className="l-noteline"><Link href="/orders">{t(`Order #${m.text} saved`, `#${m.text} ඕඩර් එක සේව් කළා`)}</Link></p> : (
            <div key={m.id} className={cn("l-msg", m.who === "customer" ? "in" : "out")} style={m.who === "owner" ? { background: "var(--rx-ink)", color: "var(--rx-surface)" } : undefined}>
              {m.kind !== "text" && m.kind !== "order" ? `[${{ picture: t("picture", "පින්තූරයක්"), voice: t("voice message", "වොයිස් එකක්"), file: t("file", "ෆයිල් එකක්"), other: t("something else", "වෙන දෙයක්") }[m.kind] ?? m.kind}] ` : ""}{m.text}
              <small>{m.who === "lami" ? "Lami · " : m.who === "owner" ? t("You · ", "ඔයා · ") : ""}{when(m.at, lang)}{m.state === "failed" ? ` · ${t("not sent", "ගියේ නෑ")}` : ""}</small>
            </div>
          ))}
        </div>
        <div className="grid gap-3 border-t border-line p-3 sm:p-4">
          {chat.draft?.text ? (
            <div className="grid gap-3 rounded-md border border-brand bg-brand-soft p-4">
              <p className="flex items-center gap-2 type-label text-brand"><Face size={22} />{t("Lami would say", "ලාමි කියන්නේ")}</p>
              <p className="type-body whitespace-pre-wrap text-ink">{chat.draft.text}</p>
              <div className="flex flex-wrap gap-2"><Button size="sm" loading={busy === "lami"} disabled={late} icon={<Send aria-hidden size={14} />} onClick={() => void send("lami", chat.draft!.text)}>{t("Send this", "මේක යවන්න")}</Button><Button size="sm" variant="secondary" icon={<Pencil aria-hidden size={14} />} onClick={() => setText(chat.draft!.text)}>{t("Change it", "වෙනස් කරන්න")}</Button></div>
            </div>
          ) : null}
          {late ? <p className="type-small text-ink-muted">{t("More than 24 hours since this customer wrote. Meta lets you answer when they write again.", "මේ කස්ටමර් ලියලා පැය 24කට වඩා වෙලා. ආයෙත් ලිව්වාම උත්තර දෙන්න පුළුවන්.")}</p> : (
            <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void send("owner", text); }}>
              <textarea value={text} rows={1} maxLength={2000} onChange={(e) => setText(e.target.value)} aria-label={t("Your answer", "ඔයාගේ උත්තරේ")} placeholder={t("Write yourself…", "ඔයාම ලියන්න…")} className="field-sizing-content max-h-36 min-h-11 flex-1 resize-none rounded-md border border-line-strong bg-surface-raised px-3 py-2.5 text-[16px] text-ink outline-none placeholder:text-ink-muted focus-visible:focus-ring" onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (text.trim()) void send("owner", text); } }} />
              <Button type="button" variant="secondary" loading={busy === "write"} icon={<Sparkles aria-hidden size={16} />} aria-label={t("Ask Lami to write", "ලාමිට ලියන්න කියන්න")} onClick={() => void act("write", () => writeReply(chat.id))}><span className="max-sm:hidden">{t("Lami, write", "ලාමි ලියන්න")}</span></Button>
              <Button type="submit" loading={busy === "owner"} disabled={!text.trim()} icon={<Send aria-hidden size={16} />} aria-label={t("Send", "යවන්න")}><span className="max-sm:hidden">{t("Send", "යවන්න")}</span></Button>
            </form>
          )}
        </div>
      </div>
      <aside className="hidden min-h-0 overflow-y-auto border-l border-line xl:block">{side}</aside>
      <Dialog open={info} onOpenChange={setInfo} title={t("Customer", "කස්ටමර්")} closeLabel={t("Close", "වහන්න")}>{side}</Dialog>
      {edit ? <PersonDialog person={person} onClose={() => setEdit(false)} /> : null}
      {order ? <OrderDialog products={products} chat={chat.id} start={{ name: person.name, phone: person.phone, address: person.address, product_id: chat.product_id ?? "" }} onClose={() => setOrder(false)} /> : null}
    </div>
  );
}

export function PersonDialog({ person, onClose }: { person: Person; onClose: () => void }) {
  const t = useT();
  const { act, busy } = useAct();
  const [v, setV] = useState({ name: person.name, phone: person.phone, address: person.address, note: person.note, tags: person.tags.join(", ") });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} title={t("Edit customer", "කස්ටමර් වෙනස් කරන්න")} closeLabel={t("Close", "වහන්න")} footer={<Button loading={busy === "person"} icon={<NotebookPen aria-hidden size={16} />} onClick={() => void act("person", () => savePerson({ id: person.id, ...v, tags: v.tags.split(",") }), t("Saved", "සේව් වුණා"), onClose)}>{t("Save", "සේව් කරන්න")}</Button>}>
      <div className="grid gap-4">
        <Field label={t("Name", "නම")}><Input value={v.name} maxLength={120} onChange={set("name")} /></Field>
        <Field label={t("Phone", "ෆෝන්")}><Input value={v.phone} maxLength={30} inputMode="tel" onChange={set("phone")} /></Field>
        <Field label={t("Address", "ලිපිනය")}><Textarea value={v.address} maxLength={400} onChange={set("address")} /></Field>
        <Field label={t("Tags", "ටැග්")} hint={t("Split with commas: VIP, Kandy", "කොමා වලින් වෙන් කරන්න: VIP, Kandy")}><Input value={v.tags} onChange={set("tags")} /></Field>
        <Field label={t("Your note", "ඔයාගේ සටහන")} hint={t("Only you see this.", "මේක පේන්නේ ඔයාට විතරයි.")}><Textarea value={v.note} maxLength={1000} onChange={set("note")} /></Field>
      </div>
    </Dialog>
  );
}
