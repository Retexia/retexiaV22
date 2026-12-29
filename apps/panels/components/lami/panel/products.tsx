"use client";

import { Badge, Button, Card, Dialog, Input, Textarea } from "@retexia/ui";
import { ConfirmDialog } from "@retexia/ui/admin";
import { EyeOff, Pencil, Plus, WandSparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { hideProduct, saveProduct } from "@/app/lami/actions";
import { useT, useText } from "../lang";
import { ProductForm } from "../product-form";
import { Field, Pic, useAct } from "./bits";

type P = { id: string; name: string; price: string; facts: string; health: boolean; posts: number };

export function ProductsView({ items }: { items: P[] }) {
  const t = useT(), tx = useText(), router = useRouter();
  const { act, busy } = useAct();
  const [add, setAdd] = useState(!items.length), [edit, setEdit] = useState<P | null>(null), [gone, setGone] = useState<P | null>(null);
  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4"><div className="grid gap-1"><h1 className="type-h1 text-ink">{t("Products", "බඩු")}</h1><p className="type-body text-ink-muted">{t("Lami only says what you write here. More true facts make better posts and answers.", "ලාමි කියන්නේ මෙතන ලියපු දේවල් විතරයි. ඇත්ත විස්තර වැඩි වෙන තරමට හොඳයි.")}</p></div>{add ? null : <Button icon={<Plus aria-hidden size={16} />} onClick={() => setAdd(true)}>{tx.product.add}</Button>}</header>
      {add ? <Card className="!p-5"><ProductForm onDone={() => { setAdd(false); router.refresh(); }} /></Card> : null}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((p) => (
          <Card as="li" key={p.id} padded={false} className="flex flex-col overflow-hidden">
            <Pic src={`/media/product/${p.id}?w=400`} alt={p.name} ratio="4 / 3" contain className="w-full" />
            <div className="flex flex-1 flex-col gap-2 p-4">
              <p className="type-h3 text-ink">{p.name}</p>
              <p className="flex flex-wrap items-center gap-2"><span className="type-label text-brand">{p.price ? `Rs ${p.price}` : t("No price", "මිලක් නෑ")}</span>{p.posts ? <Badge>{t(p.posts === 1 ? "1 post" : `${p.posts} posts`, `පෝස්ට් ${p.posts}`)}</Badge> : null}{p.health ? <Badge tone="warning">{t("WhatsApp: phone only", "WhatsApp: ෆෝන් විතරයි")}</Badge> : null}</p>
              <p className="line-clamp-3 flex-1 type-small text-ink-muted">{p.facts || t("No facts yet. Add size, colour and what it does.", "විස්තර නෑ. සයිස්, පාට, කරන දේ එකතු කරන්න.")}</p>
              <div className="flex gap-2 pt-1"><Button size="sm" href={`/new?product=${p.id}`} icon={<WandSparkles aria-hidden size={14} />}>{t("Make a post", "පෝස්ට් එකක්")}</Button><Button size="sm" variant="secondary" icon={<Pencil aria-hidden size={14} />} onClick={() => setEdit(p)}>{t("Edit", "වෙනස් කරන්න")}</Button><Button size="sm" variant="ghost" icon={<EyeOff aria-hidden size={14} />} aria-label={`${tx.product.remove}: ${p.name}`} onClick={() => setGone(p)} /></div>
            </div>
          </Card>
        ))}
      </ul>
      <ConfirmDialog open={Boolean(gone)} onOpenChange={(o) => { if (!o) setGone(null); }} title={t(`Hide ${gone?.name ?? ""}?`, `${gone?.name ?? ""} හංගනවද?`)} description={t("Lami stops selling it. Old posts and orders stay.", "ලාමි ඒක විකුණන්නේ නෑ. පරණ පෝස්ට්, ඕඩර්ස් තියෙනවා.")} confirmLabel={tx.product.remove} onConfirm={async () => { await act("gone", () => hideProduct(gone!.id), tx.product.removed); setGone(null); }} />
      {edit ? (
        <Dialog open onOpenChange={(o) => { if (!o) setEdit(null); }} title={t("Edit product", "බඩුව වෙනස් කරන්න")} closeLabel={t("Close", "වහන්න")} footer={<Button loading={busy === "edit"} onClick={() => void act("edit", () => saveProduct({ id: edit.id, name: edit.name, price: edit.price, facts: edit.facts }), t("Saved", "සේව් වුණා"), () => setEdit(null))}>{t("Save", "සේව් කරන්න")}</Button>}>
          <div className="grid gap-4"><Field label={tx.product.name}><Input value={edit.name} maxLength={80} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field><Field label={tx.product.price}><Input value={edit.price} maxLength={20} onChange={(e) => setEdit({ ...edit, price: e.target.value })} /></Field><Field label={tx.product.facts} hint={tx.product.factsNote}><Textarea rows={5} value={edit.facts} maxLength={400} onChange={(e) => setEdit({ ...edit, facts: e.target.value })} /></Field></div>
        </Dialog>
      ) : null}
    </div>
  );
}
