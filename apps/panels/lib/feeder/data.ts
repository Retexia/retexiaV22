import "server-only";

import type { Space } from "./brand";
import { readColumns, type BulkColumn, type CourierProduct } from "./courier";
import { feederDb } from "./db";
import { lfDb } from "./lingo-feeder/db";

export type CatalogProduct = { product_id: number; product_name: string; price: number; delivery_fee: number };
export type MyProduct = CatalogProduct & { form_names: string[]; my_price: number | null };
export type FeederCustomer = { name: string | null; crm_links: string[]; spaces: Space[]; bulk_columns: BulkColumn[] | null };

/** 0061 (MetaFlow) isn't run yet: a new column or function is missing. Feeder keeps working the old way. */
export const before0061 = (e: { code?: string; message?: string } | null | undefined) =>
  Boolean(e) &&
  (e!.code === "42703" || e!.code === "PGRST202" || e!.code === "PGRST204" || (/owner_id|spaces|bulk_columns|join_space|sku/.test(e!.message ?? "") && /does not exist|could not find/i.test(e!.message ?? "")));

/** Feeder's shared products (active), for the "Add product" search. A MetaFlow customer's own products are never in it. */
export async function catalog(): Promise<CatalogProduct[]> {
  const q = () => feederDb().from("products").select("product_id, product_name, price, delivery_fee").eq("active", true).order("product_name");
  let { data, error } = await q().is("owner_id", null);
  if (before0061(error)) ({ data, error } = await q());
  if (error) throw new Error(`Feeder products: ${error.message}`);
  return (data ?? []).map((p) => ({ product_id: p.product_id, product_name: p.product_name, price: Number(p.price), delivery_fee: Number(p.delivery_fee) }));
}

/** The customer's Feeder row (null = not set up yet) and their products with form names (Feeder's and their own). */
export async function mySetup(userId: string): Promise<{ customer: FeederCustomer | null; products: MyProduct[] }> {
  const db = feederDb();
  const [{ data: c, error }, { data: rows }] = await Promise.all([
    db.from("customers").select("*").eq("user_id", userId).maybeSingle(),
    db.from("customer_products").select("product_id, form_names, price, created_at, products(product_name, price, delivery_fee)").eq("user_id", userId).order("created_at"),
  ]);
  if (error) throw new Error(`Feeder customer: ${error.message}`);
  const products = ((rows ?? []) as unknown as { product_id: number; form_names: string[]; price: number | null; products: { product_name: string; price: number; delivery_fee: number } | null }[])
    .filter((r) => r.products)
    .map((r) => ({
      product_id: r.product_id,
      product_name: r.products!.product_name,
      price: Number(r.products!.price),
      delivery_fee: Number(r.products!.delivery_fee),
      form_names: r.form_names ?? [],
      my_price: r.price == null ? null : Number(r.price),
    }));
  const customer = c ? { name: c.name, crm_links: c.crm_links ?? [], spaces: ((c.spaces as Space[] | undefined) ?? ["feeder"]) as Space[], bulk_columns: readColumns(c.bulk_columns) } : null;
  return { customer, products };
}

/** A MetaFlow customer's own product, everything the editor shows (feeder.products + their form names + lingo_feeder.products). */
export type OwnProduct = {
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

export async function ownProducts(userId: string): Promise<OwnProduct[]> {
  const db = feederDb();
  const [{ data: base, error }, { data: forms }] = await Promise.all([
    db.from("products").select("product_id, product_name, price, delivery_fee, sku").eq("owner_id", userId).eq("active", true).order("product_name"),
    db.from("customer_products").select("product_id, form_names, price").eq("user_id", userId),
  ]);
  if (error) throw new Error(`Your products: ${error.message}`);
  const list = base ?? [];
  if (!list.length) return [];
  const { data: facts } = await lfDb()
    .from("products")
    .select("product_id, ad_text, short_description, long_description, how_to_use, precautions, benefits, ingredients, aliases, keywords, picture_url, faqs")
    .eq("owner_id", userId)
    .in("product_id", list.map((p) => p.product_id));
  const f = new Map((facts ?? []).map((r) => [r.product_id as number, r as Record<string, unknown>]));
  const m = new Map((forms ?? []).map((r) => [r.product_id as number, r as { form_names: string[]; price: number | null }]));
  const s = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
  return list.map((p) => {
    const x = f.get(p.product_id) ?? {};
    const mine = m.get(p.product_id);
    return {
      product_id: p.product_id,
      name: p.product_name,
      // A price set in Lingo's product list wins (one price per product, 0047).
      price: Number(mine?.price ?? p.price),
      delivery_fee: Number(p.delivery_fee),
      sku: p.sku ?? null,
      form_names: mine?.form_names ?? [],
      ad_text: s(x.ad_text),
      short_description: s(x.short_description),
      long_description: s(x.long_description),
      how_to_use: s(x.how_to_use),
      precautions: s(x.precautions),
      benefits: s(x.benefits),
      ingredients: s(x.ingredients),
      aliases: s(x.aliases),
      keywords: s(x.keywords),
      picture_url: s(x.picture_url),
      faqs: Array.isArray(x.faqs) ? (x.faqs as { q?: unknown; a?: unknown }[]).filter((q) => typeof q?.q === "string" && typeof q?.a === "string").map((q) => ({ q: q.q as string, a: q.a as string })) : [],
    };
  });
}

/** Their own products for the courier file: item code (SKU or ID) → name. */
export async function courierProducts(userId: string): Promise<CourierProduct[]> {
  const { data } = await feederDb().from("products").select("product_id, product_name, sku").eq("owner_id", userId);
  return (data ?? []).map((p) => ({ product_id: p.product_id, name: p.product_name, sku: p.sku ?? null }));
}

/** The item code a product has in the courier file: the customer's SKU, else the product ID. */
const itemCode = (p: { product_id: number; sku?: string | null }) => (p.sku?.trim() ? p.sku.trim() : String(p.product_id));

/**
 * What the n8n worker matches leads against for this customer.
 * Feeder: every Feeder product (item_code = product ID, delivery fee), with the customer's own
 * selling price, and their form names added to the product's other names, so a lead from one of
 * their forms always finds its product.
 * MetaFlow: only the customer's own products (item_code = their SKU, other names from the product).
 */
export async function productsForWorker(userId: string, space: Space = "feeder") {
  const db = feederDb();
  const q = () => db.from("products").select("*").eq("active", true);
  const all = space === "metaflow" ? q().eq("owner_id", userId) : q().or(`owner_id.is.null,owner_id.eq.${userId}`);
  const [first, { data: mine }] = await Promise.all([all, db.from("customer_products").select("product_id, form_names, price").eq("user_id", userId)]);
  let { data: list, error } = first;
  if (space === "feeder" && before0061(error)) ({ data: list, error } = await q());
  if (error) throw new Error(`Feeder products: ${error.message}`);
  const own = new Map((mine ?? []).map((m) => [m.product_id as number, m as { form_names: string[]; price: number | null }]));
  // Own products keep their other names with Lingo's product details (comma separated).
  const names = new Map<number, string[]>();
  const owned = (list ?? []).filter((p) => p.product_id >= 1_000_000).map((p) => p.product_id as number);
  if (owned.length) {
    const { data } = await lfDb().from("products").select("product_id, aliases").eq("owner_id", userId).in("product_id", owned);
    for (const r of data ?? []) names.set(r.product_id as number, String(r.aliases ?? "").split(",").map((a) => a.trim()).filter(Boolean));
  }
  return (list ?? []).map((p) => {
    const m = own.get(p.product_id);
    const code = itemCode(p);
    return {
      product_id: String(p.product_id),
      product_ID_Feeder: code,
      product_name: p.product_name as string,
      price: String(m?.price ?? p.price),
      delivery_fee: String(p.delivery_fee),
      // Their own form names (these win) and the product's other names (everyone's form names, spellings).
      form_names: (m?.form_names ?? []).join(" | "),
      aliases: [...((p.aliases as string[]) ?? []), ...(names.get(p.product_id) ?? [])].join(" | "),
      active: "TRUE",
    };
  });
}

/** Set up = their Feeder row exists and uses this panel (made by the setup page, or by saving anything). */
export async function isSetUp(userId: string, space: Space = "feeder") {
  const { data } = await feederDb().from("customers").select("*").eq("user_id", userId).maybeSingle();
  return Boolean(data) && ((data!.spaces as string[] | undefined) ?? ["feeder"]).includes(space);
}
