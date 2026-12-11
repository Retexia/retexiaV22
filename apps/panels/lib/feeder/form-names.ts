import "server-only";

import type { Space } from "./brand";
import { norm } from "./bulk/match";
import { before0061 } from "./data";
import { feederDb } from "./db";

export type FormLink = { name: string; product_id: number; form_id?: string | null; page_id?: string | null };

/**
 * "This form is that product", saved for good: the name becomes one of the product's form names
 * in My products (taken off any other product: one form, one product), and an Instant Form is
 * remembered by its id too (feeder.ad_lead_forms), so a renamed or copied form still finds it.
 * A Feeder product that wasn't in My products yet is added (Feeder's price). MetaFlow: only their
 * own products. Returns the names of products it can't use.
 */
export async function linkFormNames(userId: string, space: Space, items: FormLink[]): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!items.length) return { ok: true };
  const db = feederDb();
  const ids = [...new Set(items.map((i) => i.product_id))];
  let { data: products, error } = await db.from("products").select("*").in("product_id", ids);
  if (before0061(error)) ({ data: products, error } = await db.from("products").select("*").in("product_id", ids));
  if (error) return { ok: false, message: `Products: ${error.message}` };
  const usable = new Set(
    (products ?? [])
      .filter((p) => p.active && (space === "metaflow" ? p.owner_id === userId : !p.owner_id || p.owner_id === userId))
      .map((p) => Number(p.product_id)),
  );
  const bad = ids.filter((id) => !usable.has(id));
  if (bad.length) return { ok: false, message: space === "metaflow" ? "Pick one of your own products." : "That product isn't in the Feeder list any more." };

  const { data: rows, error: rowsError } = await db.from("customer_products").select("product_id, form_names, price").eq("user_id", userId);
  if (rowsError) return { ok: false, message: `My products: ${rowsError.message}` };
  const mine = new Map((rows ?? []).map((r) => [Number(r.product_id), { names: [...((r.form_names as string[]) ?? [])], price: (r.price as number | null) ?? null, changed: false, fresh: false }]));
  for (const it of items) {
    const name = it.name.trim().slice(0, 120);
    const key = norm(name);
    if (!key) continue;
    for (const [id, r] of mine) {
      if (id === it.product_id) continue;
      const left = r.names.filter((n) => norm(n) !== key);
      if (left.length !== r.names.length) Object.assign(r, { names: left, changed: true });
    }
    const target = mine.get(it.product_id) ?? { names: [], price: null, changed: true, fresh: true };
    if (!target.names.some((n) => norm(n) === key)) Object.assign(target, { names: [...target.names, name].slice(-30), changed: true });
    mine.set(it.product_id, target);
  }
  const now = new Date().toISOString();
  const upserts = [...mine].filter(([, r]) => r.changed).map(([product_id, r]) => ({ user_id: userId, product_id, form_names: r.names, price: r.price, updated_at: now }));
  if (upserts.length) {
    const { error: e } = await db.from("customer_products").upsert(upserts, { onConflict: "user_id,product_id" });
    if (e) return { ok: false, message: `My products: ${e.message}` };
  }

  const forms = items.filter((i) => i.form_id && i.page_id && /^\d{5,25}$/.test(i.form_id) && /^\d{5,25}$/.test(i.page_id));
  if (forms.length) {
    const { error: e } = await db.from("ad_lead_forms").upsert(
      forms.map((f) => ({ user_id: userId, platform: "meta", page_id: f.page_id!, form_id: f.form_id!, name: f.name.trim().slice(0, 300), product_id: f.product_id })),
      { onConflict: "user_id,platform,form_id" },
    );
    if (e) console.error("[feeder] lead forms", e.message);
  }
  return { ok: true };
}
