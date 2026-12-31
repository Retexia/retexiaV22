import type { Metadata } from "next";
import { NewPost } from "@/components/lami/new-post";
import { DESIGNS } from "@/lib/lami/business";
import { todayInSriLanka } from "@/lib/lami/day";
import { offersOn } from "@/lib/lami/manager";
import { special } from "@/lib/lami/occasions";
import { SIZES } from "@/lib/lami/options";
import { addDays } from "@/lib/lami/plan";
import { left, products, profileOf, requireShop, samples } from "@/lib/lami/session";

export const metadata: Metadata = { title: "New post" };

export default async function NewPage({ searchParams }: { searchParams: Promise<{ product?: string; size?: string; design?: string }> }) {
  const { shop, mine } = await requireShop("/new");
  const today = todayInSriLanka();
  const [items, month, looks, q, offers, profile] = await Promise.all([products(mine), left(shop.id), samples(), searchParams, offersOn(shop.id, today), profileOf(mine)]);
  const day = special(today, addDays(today, 14)).find((d) => !d.quiet) ?? null;
  return (
    <NewPost
      items={items.map((p) => ({ id: p.id, name: p.name, price: p.price }))}
      first={items.some((p) => p.id === q.product) ? q.product! : items.length === 1 ? items[0]!.id : ""}
      design={DESIGNS.find((d) => d.key === q.design)?.value ?? ""}
      size={SIZES.find((s) => s.key === q.size)?.value ?? SIZES[0].value}
      shop={{ style: shop.style, language: shop.post_language }}
      profile={profile ? { kind: profile.kind, answers: profile.answers, designs: profile.designs } : null}
      left={month.posts.left}
      samples={Object.keys(looks)}
      offer={offers[0] ?? ""}
      day={day ? { en: day.en, si: day.si } : null}
    />
  );
}
