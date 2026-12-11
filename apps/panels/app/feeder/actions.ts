"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AccessError, dbMessage, run, type ActionResult } from "@/lib/action";
import { getFeeder } from "@/lib/feeder/access";
import { MAX_COLUMNS, SOURCE_KEYS, type BulkColumn } from "@/lib/feeder/courier";
import { feederDb } from "@/lib/feeder/db";
import { linkFormNames } from "@/lib/feeder/form-names";
import { lfDb } from "@/lib/feeder/lingo-feeder/db";
import { joinSpace } from "@/lib/feeder/space";

const SHEET = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/(e\/)?[\w-]{20,}/;
const MAX_LINKS = 20;

/** The signed-in customer with at least one package of this panel (Feeder, or MetaFlow on metaflow.retexia.com). */
async function feederAccess() {
  const feeder = await getFeeder();
  if (!feeder) throw new AccessError("Please sign in again.");
  if (!feeder.packages.some((p) => p.owned)) throw new AccessError(`${feeder.brand.name} isn't active on this account.`);
  return feeder;
}
const feederUser = async () => (await feederAccess()).user;

/** Their Feeder row, created on first use (name from their Retexia account), using this panel. */
async function ensureCustomer(user: { id: string; name: string }) {
  const { brand } = await feederAccess();
  await joinSpace(user.id, brand.space, user.name || null);
  const { data } = await feederDb().from("customers").select("name, crm_links").eq("user_id", user.id).maybeSingle();
  return (data ?? { name: user.name || null, crm_links: [] }) as { name: string | null; crm_links: string[] };
}

const done = (message: string): ActionResult => {
  revalidatePath("/", "layout");
  return { ok: true, message };
};

const productInput = z.object({
  product_id: z.number().int().positive(),
  form_names: z.array(z.string().trim().min(1).max(120)).max(30),
  price: z.number().min(0).max(10_000_000).nullable(),
});

/** Add or change one of their products: its form names and their own selling price. */
export async function saveMyProduct(input: z.input<typeof productInput>): Promise<ActionResult> {
  return run(async () => {
    const { user, brand } = await feederAccess();
    if (brand.ownProducts) return { ok: false, message: "Add your products with Add product." };
    const d = productInput.parse(input);
    const db = feederDb();
    const { data: product } = await db.from("products").select("*").eq("product_id", d.product_id).eq("active", true).maybeSingle();
    if (!product || (product.owner_id && product.owner_id !== user.id)) return { ok: false, message: "That product isn't in the Feeder list." };
    // One form name, one product (the same form can't mean two products).
    const names = [...new Map(d.form_names.map((n) => [n.toLowerCase(), n])).values()];
    await ensureCustomer(user);
    const { data: others } = await db.from("customer_products").select("product_id, form_names, products(product_name)").eq("user_id", user.id).neq("product_id", d.product_id);
    for (const o of (others ?? []) as unknown as { form_names: string[]; products: { product_name: string } | null }[]) {
      const clash = names.find((n) => (o.form_names ?? []).some((x) => x.toLowerCase() === n.toLowerCase()));
      if (clash) return { ok: false, message: `"${clash}" is already a form name of ${o.products?.product_name ?? "another product"}. Remove it there first.`, fieldErrors: { form_names: "Already used" } };
    }
    const { error } = await db
      .from("customer_products")
      .upsert({ user_id: user.id, product_id: d.product_id, form_names: names, price: d.price, updated_at: new Date().toISOString() }, { onConflict: "user_id,product_id" });
    if (error) return { ok: false, message: dbMessage(error) };
    return done(`${product.product_name} saved`);
  });
}

const formLinks = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(300),
      product_id: z.number().int().positive(),
      form_id: z.string().regex(/^\d{5,25}$/).nullable().optional(),
      page_id: z.string().regex(/^\d{5,25}$/).nullable().optional(),
    }),
  )
  .min(1)
  .max(200);

/** Bulk create: "these forms are these products", picked once and kept (My products + the Instant Form). */
export async function linkForms(input: z.input<typeof formLinks>): Promise<ActionResult> {
  return run(async () => {
    const { user, brand } = await feederAccess();
    const items = formLinks.parse(input);
    await ensureCustomer(user);
    const r = await linkFormNames(user.id, brand.space, items);
    if (!r.ok) return { ok: false, message: r.message };
    return done(items.length === 1 ? "Saved to your products" : `${items.length} forms saved to your products`);
  });
}

export async function removeMyProduct(input: { product_id: number }): Promise<ActionResult> {
  return run(async () => {
    const { user, brand } = await feederAccess();
    if (brand.ownProducts) return removeOwnProduct(input);
    const id = z.number().int().positive().parse(input.product_id);
    const { error } = await feederDb().from("customer_products").delete().eq("user_id", user.id).eq("product_id", id);
    if (error) return { ok: false, message: dbMessage(error) };
    return done("Product removed");
  });
}

export async function saveFeederName(input: { name: string }): Promise<ActionResult> {
  return run(async () => {
    const user = await feederUser();
    const name = z.string().trim().min(1, "Enter your name or shop name").max(120).parse(input.name);
    await ensureCustomer(user);
    const { error } = await feederDb().from("customers").update({ name, updated_at: new Date().toISOString() }).eq("user_id", user.id);
    if (error) return { ok: false, message: dbMessage(error) };
    return done("Saved");
  });
}

/** Saves a CRM Google Sheet link (view access) to their account. */
export async function addCrmLink(input: { link: string }): Promise<ActionResult> {
  return run(async () => {
    const user = await feederUser();
    const link = z.string().trim().max(500).regex(SHEET, "Paste a Google Sheet link (docs.google.com/spreadsheets/…)").parse(input.link);
    const c = await ensureCustomer(user);
    const links = c.crm_links ?? [];
    if (links.includes(link)) return { ok: false, message: "This link is already saved." };
    if (links.length >= MAX_LINKS) return { ok: false, message: `Up to ${MAX_LINKS} CRM links. Remove one first.` };
    const { error } = await feederDb().from("customers").update({ crm_links: [...links, link], updated_at: new Date().toISOString() }).eq("user_id", user.id);
    if (error) return { ok: false, message: dbMessage(error) };
    return done("CRM link saved");
  });
}

export async function removeCrmLink(input: { link: string }): Promise<ActionResult> {
  return run(async () => {
    const user = await feederUser();
    const link = z.string().max(500).parse(input.link);
    const c = await ensureCustomer(user);
    const { error } = await feederDb()
      .from("customers")
      .update({ crm_links: (c.crm_links ?? []).filter((l) => l !== link), updated_at: new Date().toISOString() })
      .eq("user_id", user.id);
    if (error) return { ok: false, message: dbMessage(error) };
    return done("CRM link removed");
  });
}

/** Setup finished (or skipped): their Feeder row exists, so the panel opens normally. */
export async function finishFeederSetup(): Promise<ActionResult> {
  return run(async () => {
    const user = await feederUser();
    await ensureCustomer(user);
    return done("You're all set");
  });
}

// ---------------------------------------------------------------------------
// MetaFlow: the customer's own products (0061)
// ---------------------------------------------------------------------------

const text = (max: number) => z.string().trim().max(max, `Up to ${max} characters`).optional().nullable();
const ownInput = z.object({
  product_id: z.number().int().min(1_000_000).optional().nullable(),
  name: z.string().trim().min(1, "Enter the product's name").max(200),
  price: z.number({ message: "Enter the price" }).min(0).max(10_000_000),
  delivery_fee: z.number().min(0).max(1_000_000).nullable().optional(),
  sku: z.string().trim().max(60, "Up to 60 characters").optional().nullable(),
  form_names: z.array(z.string().trim().min(1).max(120)).max(30, "Up to 30 form names"),
  ad_text: text(3000),
  short_description: text(300),
  long_description: z.string().trim().max(1024, "WhatsApp shows up to 1,024 characters with a photo").optional().nullable(),
  how_to_use: text(1500),
  precautions: text(1500),
  benefits: text(1500),
  ingredients: text(1500),
  aliases: text(500),
  keywords: text(500),
  picture_url: z.union([z.literal(""), z.string().trim().url().startsWith("https://", "Use an https:// link")]).optional().nullable(),
  faqs: z.array(z.object({ q: z.string().trim().min(2).max(300), a: z.string().trim().min(2).max(600) })).max(30).optional(),
});
export type OwnProductInput = z.input<typeof ownInput>;

const OWN_ERRORS: Record<string, [string, string?]> = {
  name: ["Enter the product's name.", "name"],
  price: ["Enter a price.", "price"],
  delivery_fee: ["Check the delivery fee.", "delivery_fee"],
  sku: ["Up to 60 characters.", "sku"],
  picture_url: ["Use an https:// link for the photo.", "picture_url"],
  long_description: ["WhatsApp shows up to 1,024 characters with a photo.", "long_description"],
  form_names_count: ["Up to 30 form names.", "form_names"],
  not_found: ["That product isn't on your account any more. Refresh the page."],
  name_taken: ["You already have a product with this name.", "name"],
  sku_taken: ["Another of your products has this item code.", "sku"],
  too_many: ["Up to 500 products. Remove one you no longer sell first."],
};

/** Adds or changes one of their own products (MetaFlow): everything in one go (feeder.save_own_product). */
export async function saveOwnProduct(input: OwnProductInput): Promise<ActionResult<{ product_id: number }>> {
  return run(async () => {
    const { user, brand } = await feederAccess();
    if (!brand.ownProducts) return { ok: false, message: "Feeder products are picked from Feeder's list." };
    const d = ownInput.parse(input);
    await joinSpace(user.id, brand.space, user.name || null);
    const { data, error } = await feederDb().rpc("save_own_product", { p_user: user.id, p: { ...d, picture_url: d.picture_url || null, faqs: d.faqs ?? [] } });
    if (error) return { ok: false, message: dbMessage(error) };
    const r = data as { ok: boolean; error?: string; detail?: string; product_id?: number };
    if (!r.ok) {
      if (r.error === "form_name_taken") return { ok: false, message: `"${r.detail}" is already a form name of another of your products. Remove it there first.`, fieldErrors: { form_names: "Already used" } };
      const [message, field] = OWN_ERRORS[r.error ?? ""] ?? ["Couldn't save the product. Please try again."];
      return { ok: false, message, fieldErrors: field ? { [field]: message } : undefined };
    }
    revalidatePath("/", "layout");
    return { ok: true, message: `${d.name} saved`, data: { product_id: r.product_id! } };
  });
}

export async function removeOwnProduct(input: { product_id: number }): Promise<ActionResult> {
  return run(async () => {
    const { user, brand } = await feederAccess();
    if (!brand.ownProducts) return { ok: false, message: "Not available here." };
    const id = z.number().int().min(1_000_000).parse(input.product_id);
    const { data, error } = await feederDb().rpc("remove_own_product", { p_user: user.id, p_id: id });
    if (error) return { ok: false, message: dbMessage(error) };
    if (!(data as { ok: boolean }).ok) return { ok: false, message: "That product isn't on your account any more." };
    return done("Product removed");
  });
}

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** A product photo (public: WhatsApp and the ads download it). Bucket "lingo-products", under metaflow/{user id}/. */
export async function uploadOwnProductPhoto(form: FormData): Promise<ActionResult<{ url: string }>> {
  return run(async () => {
    const { user, brand } = await feederAccess();
    if (!brand.ownProducts) return { ok: false, message: "Not available here." };
    const file = form.get("file");
    if (!(file instanceof File)) return { ok: false, message: "Choose a photo." };
    const ext = PHOTO_TYPES[file.type];
    if (!ext) return { ok: false, message: "Use a JPG, PNG or WebP photo." };
    if (file.size > 5 * 1024 * 1024) return { ok: false, message: "Photos must be under 5 MB." };
    const path = `metaflow/${user.id}/${crypto.randomUUID()}.${ext}`;
    const storage = lfDb().storage.from("lingo-products");
    const { error } = await storage.upload(path, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
    if (error) return { ok: false, message: error.message.includes("Bucket") ? "Photo storage is not set up yet." : error.message };
    return { ok: true, message: "Photo uploaded", data: { url: storage.getPublicUrl(path).data.publicUrl } };
  });
}

const columnsInput = z
  .array(
    z.object({
      header: z.string().trim().min(1, "Give every column a heading").max(60),
      source: z.enum(SOURCE_KEYS as [BulkColumn["source"], ...BulkColumn["source"][]]),
      value: z.string().max(100).optional(),
    }),
  )
  .min(1, "Keep at least one column")
  .max(MAX_COLUMNS, `Up to ${MAX_COLUMNS} columns`)
  .nullable();

/** MetaFlow: the courier file's columns (null = the standard file). */
export async function saveBulkColumns(input: { columns: BulkColumn[] | null }): Promise<ActionResult> {
  return run(async () => {
    const { user, brand } = await feederAccess();
    if (!brand.ownProducts) return { ok: false, message: "Feeder's courier file has a fixed format." };
    const cols = columnsInput.parse(input.columns)?.map((c) => ({ header: c.header.replace(/[\r\n\t]+/g, " "), source: c.source, ...(c.source === "fixed" ? { value: (c.value ?? "").replace(/[\r\n]+/g, " ") } : {}) })) ?? null;
    await joinSpace(user.id, brand.space, user.name || null);
    const { error } = await feederDb().from("customers").update({ bulk_columns: cols, updated_at: new Date().toISOString() }).eq("user_id", user.id);
    if (error) return { ok: false, message: dbMessage(error) };
    return done(cols ? "Courier file columns saved" : "Back to the standard courier file");
  });
}
