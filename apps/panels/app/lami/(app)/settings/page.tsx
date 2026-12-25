import type { Metadata } from "next";
import { SettingsForm } from "@/components/lami/settings-form";
import { webUrl } from "@/lib/env";
import { products, requireShop, samples } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { shop, mine } = await requireShop("/settings");
  const [items, looks] = await Promise.all([products(mine), samples()]);
  return <SettingsForm shop={shop} items={items.map((p) => ({ id: p.id, name: p.name, price: p.price }))} samples={Object.keys(looks)} signOut={`${webUrl()}/logout`} />;
}
