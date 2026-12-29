"use client";

import { Badge, Button, Card, Input } from "@retexia/ui";
import { LinkTabs } from "@retexia/ui/admin";
import { Download, MessageCircle, Pencil, Search } from "lucide-react";
import { useState } from "react";
import type { Person } from "@/lib/lami/manager";
import { localPhone } from "@/lib/lami/csv";
import { CHANNEL, when } from "@/lib/lami/words";
import { useLang, useT } from "../lang";
import { Face2, Heat } from "./bits";
import { PersonDialog } from "./inbox";

export type Who = Person & { chat: { id: string; heat: number; status: string } | null; lami_orders: { id: string; status: string }[] };

export function CustomersView({ list, show, find, practice }: { list: Who[]; show: string; find: string; practice: number }) {
  const t = useT(), lang = useLang();
  const [edit, setEdit] = useState<Who | null>(null);
  const tab = (value: string, label: string, count: number | null = null) => ({ href: `/customers?show=${value}`, label, active: show === value, count });
  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4"><div className="grid gap-1"><h1 className="type-h1 text-ink">{t("Customers", "කස්ටමර්ස්ලා")}</h1><p className="type-body text-ink-muted">{t("Lami fills this list by himself from your chats and orders.", "ලාමි චැට් සහ ඕඩර්ස් වලින් මේක තනියම පුරවනවා.")}</p></div><a href="/customers/export" download className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong bg-surface-raised px-4 type-label text-ink transition-hover hover:border-brand focus-visible:focus-ring"><Download aria-hidden size={16} />{t("Excel file", "Excel ෆයිල්")}</a></header>
      <LinkTabs label={t("Which customers", "මොන කස්ටමර්ස්ලාද")} items={[tab("all", t("Everyone", "ඔක්කොම")), tab("buyers", t("Bought", "ගත්ත අය")), tab("hot", t("Ready to buy", "ගන්න සූදානම්")), tab("practice", t("Practice", "පුහුණු"), practice || null)]} />
      <form action="/customers" className="relative max-w-md"><input type="hidden" name="show" value={show} /><Search aria-hidden size={16} className="absolute top-3 left-3 text-ink-muted" /><Input name="q" defaultValue={find} aria-label={t("Find a customer", "කස්ටමර් කෙනෙක් හොයන්න")} placeholder={t("Name, phone, town or tag", "නම, ෆෝන්, නගරය හරි ටැග් එක")} className="pl-9" /></form>
      {list.length ? (
        <Card padded={false} className="overflow-hidden"><ul>
          {list.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 last:border-0">
              <Face2 name={p.name || p.phone || "?"} channel={p.channel} />
              <div className="min-w-0 flex-1 basis-44"><p className="truncate type-label text-ink">{p.name || p.phone || t("Customer", "කස්ටමර්")}</p><p className="truncate type-small text-ink-muted">{[p.phone ? localPhone(p.phone) : CHANNEL[p.channel], p.address].filter(Boolean).join(" · ")}</p></div>
              <span className="flex flex-wrap gap-1.5"><Heat value={p.chat?.heat ?? 0} />{p.lami_orders.length ? <Badge tone="success">{t(p.lami_orders.length === 1 ? "1 order" : `${p.lami_orders.length} orders`, `ඕඩර්ස් ${p.lami_orders.length}`)}</Badge> : null}{p.tags.map((x) => <Badge key={x}>{x}</Badge>)}</span>
              <span className="type-small text-ink-muted tabular-nums">{when(p.last_at, lang)}</span>
              <span className="flex gap-1.5"><Button size="sm" variant="ghost" icon={<Pencil aria-hidden size={14} />} aria-label={t("Edit", "වෙනස් කරන්න")} onClick={() => setEdit(p)} />{p.chat ? <Button size="sm" variant="ghost" href={`/inbox?chat=${p.chat.id}`} icon={<MessageCircle aria-hidden size={14} />} aria-label={t("Open the chat", "චැට් එක අරින්න")} /> : null}</span>
            </li>
          ))}
        </ul></Card>
      ) : <Card className="!p-6"><p className="type-h3 text-ink">{t("Nobody here yet.", "මෙතන තාම කවුරුත් නෑ.")}</p><p className="mt-1 type-body text-ink-muted">{t("Customers appear as soon as they write to you.", "කස්ටමර්ස්ලා ලිව්ව ගමන් මෙතනට එනවා.")}</p></Card>}
      {edit ? <PersonDialog person={edit} onClose={() => setEdit(null)} /> : null}
    </div>
  );
}
