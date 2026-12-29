"use client";

import { Button, Card, Dialog, Input, Textarea } from "@retexia/ui";
import { ConfirmDialog } from "@retexia/ui/admin";
import { ImagePlus, LoaderCircle, Package, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { addPhoto, hidePhoto, photoToProduct } from "@/app/lami/manager-actions";
import { shrink } from "@/lib/lami/shrink";
import { problemText } from "@/lib/lami/text";
import { useT, useText } from "../lang";
import { Field, Pic, useAct } from "./bits";

export function PhotosView({ list }: { list: { id: string; note: string }[] }) {
  const t = useT(), tx = useText(), router = useRouter();
  const { act, busy } = useAct();
  const [up, setUp] = useState(0), [gone, setGone] = useState(""), [make, setMake] = useState<{ photo: string; name: string; price: string; facts: string } | null>(null);
  const upload = async (files: File[]) => {
    let good = 0;
    setUp(files.length);
    for (const f of files.slice(0, 20)) {
      try {
        const data = new FormData();
        data.set("file", await shrink(f));
        data.set("note", f.name.replace(/\.\w+$/, ""));
        const r = await addPhoto(data);
        if (r.ok) good++; else toast.error(`${f.name}: ${problemText(tx, r.problem)}`);
      } catch { toast.error(`${f.name}: ${tx.common.offline}`); }
      setUp((n) => n - 1);
    }
    setUp(0);
    if (good) toast.success(t(`${good} photos saved`, `ෆොටෝ ${good}ක් සේව් වුණා`));
    router.refresh();
  };
  return (
    <div className="grid gap-5">
      <header className="grid gap-1"><h1 className="type-h1 text-ink">{t("Photo library", "ෆොටෝ එකතුව")}</h1><p className="type-body text-ink-muted">{t("Keep all your real product photos here. Turn any of them into a product.", "ඔයාගේ ඇත්ත ෆොටෝ ඔක්කොම මෙතන තියන්න. එකකින් බඩුවක් හදන එක ලේසියි.")}</p></header>
      <label className="grid cursor-pointer justify-items-center gap-2 rounded-lg border-2 border-dashed border-line-strong bg-surface-raised p-8 text-center transition-hover hover:border-brand has-[input:focus-visible]:focus-ring" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!up) void upload([...e.dataTransfer.files]); }}>
        <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={up > 0} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) void upload(f); }} />
        {up ? <LoaderCircle aria-hidden size={28} className="animate-spin text-brand" /> : <ImagePlus aria-hidden size={28} className="text-brand" />}
        <span className="type-label text-ink" role="status">{up ? t(`${up} photos to go…`, `තව ෆොටෝ ${up}යි…`) : t("Choose photos or drop them here", "ෆොටෝ තෝරන්න, නැත්නම් මෙතනට දාන්න")}</span>
        <span className="type-small text-ink-muted">{t("JPG, PNG or WebP, up to 20 at a time", "JPG, PNG, WebP. එක පාරට 20ක්")}</span>
      </label>
      {list.length ? (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {list.map((p) => (
            <Card as="li" key={p.id} padded={false} className="overflow-hidden"><Pic src={`/media/photo/${p.id}?w=400`} alt={p.note} ratio="1" contain className="w-full" /><div className="flex flex-wrap items-center justify-end gap-1 p-2"><Button size="sm" variant="ghost" className="min-w-0 flex-1 max-[400px]:basis-full max-[400px]:!px-1" icon={<Package aria-hidden size={14} />} onClick={() => setMake({ photo: p.id, name: "", price: "", facts: "" })}>{t("Make a product", "බඩුවක් කරන්න")}</Button><button type="button" onClick={() => setGone(p.id)} aria-label={`${t("Take out", "අයින් කරන්න")} ${p.note}`} className="grid size-9 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-surface-sunk hover:text-danger focus-visible:focus-ring"><Trash2 aria-hidden size={15} /></button></div></Card>
          ))}
        </ul>
      ) : null}
      <ConfirmDialog open={Boolean(gone)} onOpenChange={(o) => { if (!o) setGone(""); }} title={t("Take this photo out?", "මේ ෆොටෝ එක අයින් කරනවද?")} description={t("Products and posts that use it stay.", "ඒකෙන් හදපු බඩු, පෝස්ට් එහෙමම තියෙනවා.")} confirmLabel={t("Take out", "අයින් කරන්න")} onConfirm={async () => { await act("gone", () => hidePhoto(gone)); setGone(""); }} />
      {make ? (
        <Dialog open onOpenChange={(o) => { if (!o) setMake(null); }} title={t("Make a product", "බඩුවක් කරන්න")} closeLabel={t("Close", "වහන්න")} footer={<Button loading={busy === "make"} onClick={() => void act("make", () => photoToProduct(make), t("Product saved", "බඩුව සේව් වුණා"), () => { setMake(null); router.push("/products"); })}>{t("Save product", "බඩුව සේව් කරන්න")}</Button>}>
          <div className="grid gap-4 sm:grid-cols-[140px_minmax(0,1fr)]"><Pic src={`/media/photo/${make.photo}?w=400`} ratio="1" contain className="w-full rounded-md" /><div className="grid gap-4"><Field label={tx.product.name}><Input value={make.name} maxLength={80} onChange={(e) => setMake({ ...make, name: e.target.value })} /></Field><Field label={tx.product.price}><Input value={make.price} maxLength={20} inputMode="decimal" onChange={(e) => setMake({ ...make, price: e.target.value })} /></Field><Field label={tx.product.facts} hint={tx.product.factsNote}><Textarea value={make.facts} maxLength={400} onChange={(e) => setMake({ ...make, facts: e.target.value })} /></Field></div></div>
        </Dialog>
      ) : null}
    </div>
  );
}
