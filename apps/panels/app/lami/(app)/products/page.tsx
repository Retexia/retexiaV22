import type { Metadata } from "next";
import { ProductsView } from "@/components/lami/panel/products";
import { isHealth } from "@/lib/lami/brain/guard";
import { products, requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage() {
  const { mine } = await requireShop("/products");
  const [items, { data }] = await Promise.all([products(mine), mine.from("lami_posts").select("product_id").not("picture_path", "is", null).limit(1000)]);
  const made = new Map<string, number>();
  for (const p of (data as { product_id: string | null }[] | null) ?? []) if (p.product_id) made.set(p.product_id, (made.get(p.product_id) ?? 0) + 1);
  return <ProductsView items={items.map((p) => ({ id: p.id, name: p.name, price: p.price, facts: p.facts, health: isHealth(p), posts: made.get(p.id) ?? 0 }))} />;
}
