"use client";

import { Badge, Button, Card, Input, Select } from "@retexia/ui";
import { LinkTabs } from "@retexia/ui/admin";
import { Download, MessageCircle, Phone, Plus, Search, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { setOrder } from "@/app/lami/manager-actions";
import type { Order } from "@/lib/lami/manager";
import { ORDER, when } from "@/lib/lami/words";
import { Face } from "../face";
import { useLang, useT } from "../lang";
import { useAct } from "./bits";
import { OrderDialog } from "./order-dialog";

const TONE = { new: "brand", confirmed: "brand", packed: "warning", sent: "warning", delivered: "success", cancelled: "danger" } as const;
const NEXT: Partial<Record<Order["status"], Order["status"]>> = { new: "confirmed", confirmed: "packed", packed: "sent", sent: "delivered" };

export function OrdersView({ list, show, find, products, counts }: { list: Order[]; show: string; find: string; products: { id: string; name: string; price: string }[]; counts: Record<string, number> }) {
  const t = useT(), lang = useLang(), i = lang === "si" ? 1 : 0;
  const { act, busy } = useAct();
  const [add, setAdd] = useState(false);
  const tab = (value: string, label: string) => ({ href: `/orders?show=${value}`, label, active: show === value, count: counts[value] || null });
  const change = (o: Order, status: string) => void act(o.id, () => setOrder({ id: o.id, status }), t("Saved", "සේව් වුණා"));
  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1"><h1 className="type-h1 text-ink">{t("Orders", "ඕඩර්ස්")}</h1><p className="type-body text-ink-muted">{t("Lami takes the order in the chat: product, name, phone and address.", "ලාමි චැට් එකෙන්ම ඕඩර් එක ගන්නවා: බඩුව, නම, ෆෝන්, ලිපිනය.")}</p></div>
        <div className="flex gap-2"><a href="/orders/export" download className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong bg-surface-raised px-4 type-label text-ink transition-hover hover:border-brand focus-visible:focus-ring"><Download aria-hidden size={16} />{t("Excel file", "Excel ෆයිල්")}</a><Button icon={<Plus aria-hidden size={16} />} onClick={() => setAdd(true)}>{t("Add order", "ඕඩර් එකක්")}</Button></div>
      </header>
      <LinkTabs label={t("Which orders", "මොන ඕඩර්ස්ද")} items={[tab("open", t("Open", "විවෘත")), ...(["new", "confirmed", "packed", "sent", "delivered"] as const).map((s) => tab(s, ORDER[s][i])), tab("all", t("All", "ඔක්කොම")), tab("practice", t("Practice", "පුහුණු"))]} />
      <form action="/orders" className="relative max-w-md"><input type="hidden" name="show" value={show} /><Search aria-hidden size={16} className="absolute top-3 left-3 text-ink-muted" /><Input name="q" defaultValue={find} aria-label={t("Find an order", "ඕඩර් එකක් හොයන්න")} placeholder={t("Name, phone or order number", "නම, ෆෝන් හරි ඕඩර් නම්බර්")} className="pl-9" /></form>
      {list.length ? (
        <ul className="grid gap-3">
          {list.map((o) => {
            const next = NEXT[o.status];
            return (
              <Card as="li" key={o.id} className="grid gap-4 !p-4 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_auto] sm:items-center sm:!p-5">
                <div className="flex min-w-0 items-center gap-3">
                  {o.product_id ? (
                    // eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route
                    <img src={`/media/product/${o.product_id}?w=160`} alt="" loading="lazy" className="size-14 shrink-0 rounded-md bg-surface-sunk object-contain" />
                  ) : <span className="grid size-14 shrink-0 place-items-center rounded-md bg-surface-sunk"><ShoppingBag aria-hidden size={20} /></span>}
                  <div className="min-w-0"><p className="flex flex-wrap items-center gap-2 type-label text-ink">#{o.number}<Badge tone={TONE[o.status]}>{ORDER[o.status][i]}</Badge>{o.practice ? <Badge>{t("Practice", "පුහුණු")}</Badge> : null}</p><p className="truncate type-body text-ink">{o.qty} × {o.product_name}</p><p className="type-small text-ink-muted">{o.price ? `Rs ${o.price}${o.qty > 1 ? t(" each", " එකක්") : ""} · ` : ""}{when(o.created_at, lang)} · {o.taken_by === "lami" ? t("taken by Lami", "ලාමි ගත්තේ") : t("added by you", "ඔයා දැම්මේ")}</p></div>
                </div>
                <div className="min-w-0 type-body"><p className="text-ink">{o.name || t("No name yet", "නමක් නෑ")}</p><p className="type-small break-words text-ink-muted">{o.phone}{o.address ? ` · ${o.address}` : ""}</p>{o.note ? <p className="type-small text-ink-muted">{o.note}</p> : null}</div>
                <div className="flex flex-wrap items-center gap-2">
                  {next ? <Button size="sm" loading={busy === o.id} onClick={() => change(o, next)}>{ORDER[next][i]}</Button> : null}
                  <div className="w-36"><Select aria-label={t(`Status of order ${o.number}`, `ඕඩර් ${o.number} තත්ත්වය`)} placeholder={null} value={o.status} disabled={busy === o.id} onChange={(e) => change(o, e.target.value)} options={(Object.keys(ORDER) as Order["status"][]).map((s) => ({ value: s, label: ORDER[s][i] }))} /></div>
                  {o.phone ? <a href={`tel:${o.phone.replace(/[^\d+]/g, "")}`} aria-label={t(`Call ${o.name || o.phone}`, `${o.name || o.phone} ට කතා කරන්න`)} className="grid size-9 place-items-center rounded-full border border-line text-ink transition-hover hover:border-brand focus-visible:focus-ring"><Phone aria-hidden size={16} /></a> : null}
                  {o.chat_id ? <a href={`/inbox?chat=${o.chat_id}`} aria-label={t("Open the chat", "චැට් එක අරින්න")} className="grid size-9 place-items-center rounded-full border border-line text-ink transition-hover hover:border-brand focus-visible:focus-ring"><MessageCircle aria-hidden size={16} /></a> : null}
                </div>
              </Card>
            );
          })}
        </ul>
      ) : (
        <Card className="flex flex-wrap items-center gap-5 !p-6"><Face size={64} /><div className="min-w-0 flex-1 basis-60"><p className="type-h3 text-ink">{find ? t("I couldn't find that order.", "ඒ ඕඩර් එක හොයාගන්න බැරි වුණා.") : t("No orders here yet.", "මෙතන තාම ඕඩර්ස් නෑ.")}</p><p className="type-body text-ink-muted">{t("Play a customer and order something. You'll see how Lami does it.", "කස්ටමර් කෙනෙක් වගේ ඕඩර් එකක් දාලා බලන්න.")}</p></div><Button href="/try" variant="secondary">{t("Test Lami", "ලාමිව ටෙස්ට් කරන්න")}</Button></Card>
      )}
      {add ? <OrderDialog products={products} onClose={() => setAdd(false)} /> : null}
    </div>
  );
}
