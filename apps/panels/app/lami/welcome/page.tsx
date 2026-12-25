import { redirect } from "next/navigation";
import { LangSwitch } from "@/components/lami/lang-switch";
import { Setup } from "@/components/lami/setup";
import { products, requireAccess, samples } from "@/lib/lami/session";

/** First setup: shop, logo, products, style. Every step is saved, so people can leave and come back. */
export default async function Welcome({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const { shop, mine } = await requireAccess("/welcome");
  if (shop?.ready) redirect("/");
  const items = shop ? await products(mine) : [];
  const asked = Number((await searchParams).step) || 0;
  const furthest = !shop ? 1 : items.length ? 4 : 3;
  const step = asked ? Math.min(Math.max(asked, 1), furthest) : !shop ? 1 : items.length ? 4 : shop.logo_path ? 3 : 2;
  return (
    <main className="mx-auto w-full max-w-[860px] px-4 pt-4 pb-10 md:px-8 md:pt-10">
      <div className="mb-3 flex justify-end"><LangSwitch /></div>
      <Setup step={step} shop={shop} items={items.map((p) => ({ id: p.id, name: p.name, price: p.price }))} samples={Object.keys(await samples())} />
    </main>
  );
}
