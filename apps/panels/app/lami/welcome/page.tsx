import { redirect } from "next/navigation";
import { LangSwitch } from "@/components/lami/lang-switch";
import { Setup } from "@/components/lami/setup";
import { products, profileOf, requireAccess } from "@/lib/lami/session";

/** The first talk: shop, kind of business, goal, details, logo, photo, designs. A finished shop can open one step to change it. */
export default async function Welcome({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const { shop, mine } = await requireAccess("/welcome");
  const asked = Number((await searchParams).step) || 0;
  if (shop?.ready && !asked) redirect("/");
  const [items, profile] = shop ? await Promise.all([products(mine), profileOf(mine)]) : [[], null];
  const furthest = !shop ? 1 : !profile ? 2 : !profile.goal ? 3 : !items.length ? 6 : !profile.designs.length ? 7 : 8;
  // Coming back later: the first question without an answer.
  const open = furthest === 6 && !Object.keys(profile!.answers).length ? 4 : furthest;
  const step = Math.floor(asked ? Math.min(Math.max(asked, 1), furthest) : open);
  return (
    <main className="mx-auto w-full max-w-[1000px] px-4 pt-4 pb-10 md:px-8 md:pt-10">
      <div className="mb-3 flex justify-end"><LangSwitch /></div>
      <Setup step={step} shop={shop} profile={profile} items={items.map((p) => ({ id: p.id, name: p.name, price: p.price }))} />
    </main>
  );
}
