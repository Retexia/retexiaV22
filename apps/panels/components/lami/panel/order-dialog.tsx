"use client";

import { Button, Dialog, Input, Select, Textarea } from "@retexia/ui";
import { useState } from "react";
import { addOrder } from "@/app/lami/manager-actions";
import { useT } from "../lang";
import { Field, useAct } from "./bits";

export function OrderDialog({ products, chat, start, onClose }: { products: { id: string; name: string; price: string }[]; chat?: string; start?: { name: string; phone: string; address: string; product_id: string }; onClose: () => void }) {
  const t = useT();
  const { act, busy } = useAct();
  const [v, setV] = useState({ product_id: start?.product_id || (products.length === 1 ? products[0]!.id : ""), qty: "1", name: start?.name ?? "", phone: start?.phone ?? "", address: start?.address ?? "", note: "" });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} title={t("Add an order", "ඕඩර් එකක් දාන්න")} closeLabel={t("Close", "වහන්න")} footer={<Button loading={busy === "order"} onClick={() => void act("order", () => addOrder({ ...v, qty: Number(v.qty) || 1, ...(chat ? { chat_id: chat } : {}) }), t("Order saved", "ඕඩර් එක සේව් වුණා"), onClose)}>{t("Save order", "ඕඩර් එක සේව් කරන්න")}</Button>}>
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_110px]">
          <Field label={t("Product", "බඩුව")}><Select value={v.product_id} onChange={set("product_id")} placeholder={t("Choose…", "තෝරන්න…")} options={products.map((p) => ({ value: p.id, label: p.price ? `${p.name} · Rs ${p.price}` : p.name }))} /></Field>
          <Field label={t("How many", "කීයක්ද")}><Input type="number" min={1} max={999} value={v.qty} onChange={set("qty")} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label={t("Name", "නම")}><Input value={v.name} maxLength={120} onChange={set("name")} /></Field><Field label={t("Phone", "ෆෝන්")}><Input value={v.phone} maxLength={30} inputMode="tel" onChange={set("phone")} /></Field></div>
        <Field label={t("Address", "ලිපිනය")}><Textarea value={v.address} maxLength={400} onChange={set("address")} /></Field>
        <Field label={t("Note", "සටහන")}><Input value={v.note} maxLength={500} onChange={set("note")} /></Field>
      </div>
    </Dialog>
  );
}
