"use client";

import { Badge, Button, Card, Dialog, EmptyState, Field, Input, Textarea } from "@retexia/ui";
import { ImageOff, Link2, Package, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { removeOwnProduct, saveOwnProduct, uploadOwnProductPhoto } from "@/app/feeder/actions";
import { preparePhoto } from "@/lib/resize";
import { FormNames } from "./my-products";

/** One of the customer's own products, as the editor shows it (lib/feeder/data.ts OwnProduct). */
export type OwnItem = {
  product_id: number;
  name: string;
  price: number;
  delivery_fee: number;
  sku: string | null;
  form_names: string[];
  ad_text: string | null;
  short_description: string | null;
  long_description: string | null;
  how_to_use: string | null;
  precautions: string | null;
  benefits: string | null;
  ingredients: string | null;
  aliases: string | null;
  keywords: string | null;
  picture_url: string | null;
  faqs: { q: string; a: string }[];
};

type TextKey = "name" | "price" | "delivery_fee" | "sku" | "ad_text" | "short_description" | "long_description" | "how_to_use" | "precautions" | "benefits" | "ingredients" | "aliases" | "keywords" | "picture_url";
type Draft = Record<TextKey, string> & { product_id: number | null; form_names: string[]; faqs: { q: string; a: string }[] };

const money = (n: number) => `LKR ${n.toLocaleString("en-US")}`;
const toDraft = (p?: OwnItem): Draft => ({
  product_id: p?.product_id ?? null,
  name: p?.name ?? "",
  price: p ? String(p.price) : "",
  delivery_fee: p ? String(p.delivery_fee) : "",
  sku: p?.sku ?? "",
  form_names: p?.form_names ?? [],
  ad_text: p?.ad_text ?? "",
  short_description: p?.short_description ?? "",
  long_description: p?.long_description ?? "",
  how_to_use: p?.how_to_use ?? "",
  precautions: p?.precautions ?? "",
  benefits: p?.benefits ?? "",
  ingredients: p?.ingredients ?? "",
  aliases: p?.aliases ?? "",
  keywords: p?.keywords ?? "",
  picture_url: p?.picture_url ?? "",
  faqs: p?.faqs ?? [],
});
const amount = (v: string) => {
  const n = Number(v.replace(/[,\s]/g, "").replace(/^(rs\.?|lkr)/i, ""));
  return v.trim() === "" || !Number.isFinite(n) ? null : n;
};

/**
 * MetaFlow: the customer's own products. Each one is everything the tools need: the name, price
 * and delivery fee (courier file, Lingo, ads), the item code, the names of the lead forms for it
 * (Bulk create), the ad text (Autopublish), and what Lingo and Auto comment tell customers.
 */
export function OwnProducts({ products, lingoName }: { products: OwnItem[]; lingoName: string }) {
  const router = useRouter();
  const [edit, setEdit] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"save" | "photo" | null>(null);
  const [q, setQ] = useState("");
  const [link, setLink] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const shown = products.filter((p) => !q || `${p.name} ${p.sku ?? ""} ${p.form_names.join(" ")}`.toLowerCase().includes(q.toLowerCase()));

  const open = (p?: OwnItem) => {
    setErrors({});
    setLink(false);
    setEdit(toDraft(p));
  };
  const set = (k: TextKey) => (e: { target: { value: string } }) => setEdit((d) => (d ? { ...d, [k]: e.target.value } : d));
  const area = (k: TextKey, label: string, opts: { rows?: number; hint?: string; max?: number } = {}) =>
    edit ? (
      <Field label={label} hint={opts.hint} error={errors[k]} optionalLabel="Optional" className="sm:col-span-2">
        <Textarea rows={opts.rows ?? 2} maxLength={opts.max} value={edit[k]} onChange={set(k)} />
      </Field>
    ) : null;

  async function save() {
    if (!edit) return;
    const price = amount(edit.price);
    const fee = amount(edit.delivery_fee);
    const bad: Record<string, string> = {};
    if (!edit.name.trim()) bad.name = "Enter the product's name";
    if (price == null || price < 0) bad.price = "Enter the price in LKR";
    if (edit.delivery_fee.trim() && (fee == null || fee < 0)) bad.delivery_fee = "Enter the delivery fee in LKR, or leave it empty";
    if (edit.picture_url.trim() && !/^https:\/\//.test(edit.picture_url.trim())) bad.picture_url = "Use an https:// link";
    if (Object.keys(bad).length) {
      setErrors(bad);
      return toast.error("Please check the highlighted fields.");
    }
    setBusy("save");
    const r = await saveOwnProduct({
      product_id: edit.product_id,
      name: edit.name,
      price: price!,
      delivery_fee: fee ?? 0,
      sku: edit.sku || null,
      form_names: edit.form_names,
      ad_text: edit.ad_text || null,
      short_description: edit.short_description || null,
      long_description: edit.long_description || null,
      how_to_use: edit.how_to_use || null,
      precautions: edit.precautions || null,
      benefits: edit.benefits || null,
      ingredients: edit.ingredients || null,
      aliases: edit.aliases || null,
      keywords: edit.keywords || null,
      picture_url: edit.picture_url.trim() || "",
      faqs: edit.faqs.filter((f) => f.q.trim() && f.a.trim()),
    });
    setBusy(null);
    if (!r.ok) {
      setErrors(r.fieldErrors ?? {});
      return toast.error(r.message);
    }
    toast.success(r.message ?? "Saved");
    setEdit(null);
    router.refresh();
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="type-h3 text-ink">My products</h2>
          <p className="type-body text-ink-muted">
            Everything you sell. Bulk create matches leads to these by your form names, Autopublish uses their ad text and price, and {lingoName} and Auto comment answer customers from their details.
          </p>
        </div>
        <Button icon={<Plus aria-hidden size={16} strokeWidth={1.5} />} onClick={() => open()}>
          Add product
        </Button>
      </div>

      {products.length > 6 ? (
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search your products"
          placeholder="Search your products"
          className="h-9 w-full max-w-xs rounded-full border border-line-strong bg-surface-raised px-3 type-body text-ink focus-visible:border-brand focus-visible:focus-ring"
        />
      ) : null}

      {shown.length ? (
        <ul className="flex flex-col divide-y divide-line rounded-md border border-line">
          {shown.map((p) => (
            <li key={p.product_id} className="flex flex-wrap items-start gap-3 px-4 py-3">
              <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-sunk">
                {/* eslint-disable-next-line @next/next/no-img-element -- product photo URL */}
                {p.picture_url ? <img src={p.picture_url} alt="" className="size-full object-cover" loading="lazy" /> : <ImageOff aria-hidden size={18} strokeWidth={1.5} className="text-ink-muted" />}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="type-label text-ink">{p.name}</span>
                  <span className="type-code text-ink-muted">{p.sku || p.product_id}</span>
                  <span className="type-small text-ink-muted">
                    {money(p.price)} · delivery {money(p.delivery_fee)}
                  </span>
                </span>
                {p.form_names.length ? (
                  <span className="flex flex-wrap gap-1.5">
                    {p.form_names.map((n) => (
                      <Badge key={n} tone="neutral">
                        {n}
                      </Badge>
                    ))}
                  </span>
                ) : (
                  <span className="type-small text-warning">No form names yet: add the names of your lead forms for this product.</span>
                )}
                {!p.ad_text && !p.long_description ? <span className="type-small text-ink-muted">No ad text or description yet.</span> : null}
              </div>
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" icon={<Pencil aria-hidden size={14} strokeWidth={1.5} />} onClick={() => open(p)}>
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Trash2 aria-hidden size={14} strokeWidth={1.5} />}
                  onClick={async () => {
                    if (!window.confirm(`Remove ${p.name}? Orders, chats and ads that used it keep its name.`)) return;
                    const r = await removeOwnProduct({ product_id: p.product_id });
                    toast[r.ok ? "success" : "error"](r.message ?? "");
                    router.refresh();
                  }}
                >
                  <span className="sr-only">Remove {p.name}</span>
                </Button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={products.length ? "Nothing matches" : "No products yet"} icon={<Package aria-hidden size={24} strokeWidth={1.5} />}>
          Press <strong>Add product</strong> and fill in its name, price and the names of your lead forms. The rest can come later.
        </EmptyState>
      )}

      <Dialog
        open={Boolean(edit)}
        onOpenChange={(o) => !o && !busy && setEdit(null)}
        size="lg"
        title={edit?.product_id ? `Edit ${edit.name || "product"}` : "Add product"}
        footer={
          <>
            <Button variant="ghost" disabled={Boolean(busy)} onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button loading={busy === "save"} disabled={busy === "photo"} onClick={save}>
              Save product
            </Button>
          </>
        }
      >
        {edit ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" error={errors.name} required className="sm:col-span-2">
              <Input autoFocus maxLength={200} value={edit.name} onChange={set("name")} placeholder="e.g. Vitamin C Face Serum 30ml" />
            </Field>
            <Field label="Price (LKR)" hint="What your customer pays for one (cash on delivery)." error={errors.price} required>
              <Input inputMode="decimal" value={edit.price} onChange={set("price")} placeholder="2490" />
            </Field>
            <Field label="Delivery fee (LKR)" hint="Added to the price in the courier file and by Lingo." error={errors.delivery_fee} optionalLabel="Optional">
              <Input inputMode="decimal" value={edit.delivery_fee} onChange={set("delivery_fee")} placeholder="0" />
            </Field>
            <Field label="Item code / SKU" hint="Your courier's or your own code. Empty = MetaFlow's product number." error={errors.sku} optionalLabel="Optional">
              <Input maxLength={60} value={edit.sku} onChange={set("sku")} placeholder="e.g. VCS-30" />
            </Field>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <span className="type-label text-ink">Photo</span>
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex size-20 items-center justify-center overflow-hidden rounded-md border border-line bg-surface-sunk">
                  {/* eslint-disable-next-line @next/next/no-img-element -- product photo URL */}
                  {/^https:\/\//.test(edit.picture_url) ? <img src={edit.picture_url} alt="" className="size-full object-cover" /> : <ImageOff aria-hidden size={18} strokeWidth={1.5} className="text-ink-muted" />}
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  tabIndex={-1}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    setBusy("photo");
                    try {
                      const p = await preparePhoto(f);
                      const fd = new FormData();
                      fd.set("file", p.file);
                      const r = await uploadOwnProductPhoto(fd);
                      if (r.ok && r.data) setEdit((d) => (d ? { ...d, picture_url: r.data!.url } : d));
                      else toast.error(r.ok ? "Upload failed" : r.message);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "Upload failed");
                    }
                    setBusy(null);
                  }}
                />
                <Button size="sm" variant="secondary" loading={busy === "photo"} icon={<Upload aria-hidden size={14} strokeWidth={1.5} />} onClick={() => fileRef.current?.click()}>
                  {edit.picture_url ? "Change photo" : "Upload photo"}
                </Button>
                <Button size="sm" variant="ghost" icon={<Link2 aria-hidden size={14} strokeWidth={1.5} />} onClick={() => setLink((v) => !v)}>
                  Paste a link
                </Button>
                {edit.picture_url ? (
                  <Button size="sm" variant="ghost" onClick={() => setEdit({ ...edit, picture_url: "" })}>
                    Remove
                  </Button>
                ) : null}
              </div>
              {link || errors.picture_url ? (
                <Field label="Photo link" hint="A public https:// link to a JPG or PNG. WhatsApp and the ads download it." error={errors.picture_url} optionalLabel="Optional">
                  <Input type="url" value={edit.picture_url} onChange={set("picture_url")} placeholder="https://…" />
                </Field>
              ) : null}
            </div>
            <div className="sm:col-span-2">
              <FormNames value={edit.form_names} onChange={(form_names) => setEdit({ ...edit, form_names })} error={errors.form_names} placeholder="e.g. Face Serum - Leads form" />
            </div>
            {area("ad_text", "Ad text (primary text)", {
              rows: 5,
              max: 3000,
              hint: "Autopublish puts it in your ads as {details}. {price} becomes the price. Empty = the WhatsApp description below.",
            })}
            {area("long_description", "WhatsApp description", {
              rows: 5,
              max: 1024,
              hint: `${lingoName} sends it with the photo the first time a customer asks. Up to 1,024 characters. {price}, {delivery_fee} and {total} become your prices.`,
            })}
            {area("short_description", "Short description", { max: 300, hint: "One or two lines, for lists and quick answers (Autopublish {about})." })}
            {area("benefits", "What it's for / who it suits", { hint: `Helps ${lingoName} and Auto comment recommend it.` })}
            {area("how_to_use", "How to use", { hint: "Sent after an order, and when a customer asks." })}
            {area("ingredients", "Ingredients / what's inside")}
            {area("precautions", "Precautions")}
            <Field label="Other names customers use" hint="Separated by commas, in any language. They find this product in chats and lead files." error={errors.aliases} optionalLabel="Optional">
              <Input maxLength={500} value={edit.aliases} onChange={set("aliases")} />
            </Field>
            <Field label="Keywords" hint="Words that should find this product." error={errors.keywords} optionalLabel="Optional">
              <Input maxLength={500} value={edit.keywords} onChange={set("keywords")} />
            </Field>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <span className="type-label text-ink">Questions customers ask</span>
              <span className="type-small text-ink-muted">{lingoName} and Auto comment answer these the way you write them.</span>
              {edit.faqs.map((f, i) => (
                <div key={i} className="flex flex-col gap-2 rounded-md border border-line p-3">
                  <div className="flex items-start gap-2">
                    <Input
                      aria-label={`Question ${i + 1}`}
                      maxLength={300}
                      value={f.q}
                      placeholder="Question, e.g. Is it safe for sensitive skin?"
                      onChange={(e) => setEdit({ ...edit, faqs: edit.faqs.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })}
                      className="min-w-0 flex-1"
                    />
                    <Button size="sm" variant="ghost" icon={<X aria-hidden size={14} strokeWidth={1.5} />} onClick={() => setEdit({ ...edit, faqs: edit.faqs.filter((_, j) => j !== i) })}>
                      <span className="sr-only">Remove question {i + 1}</span>
                    </Button>
                  </div>
                  <Textarea
                    aria-label={`Answer ${i + 1}`}
                    rows={2}
                    maxLength={600}
                    value={f.a}
                    placeholder="Answer"
                    onChange={(e) => setEdit({ ...edit, faqs: edit.faqs.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })}
                  />
                </div>
              ))}
              {edit.faqs.length < 30 ? (
                <Button size="sm" variant="secondary" className="self-start" icon={<Plus aria-hidden size={14} strokeWidth={1.5} />} onClick={() => setEdit({ ...edit, faqs: [...edit.faqs, { q: "", a: "" }] })}>
                  Add a question
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Dialog>
    </Card>
  );
}
