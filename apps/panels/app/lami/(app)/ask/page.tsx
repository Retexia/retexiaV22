import type { Metadata } from "next";
import { AskLami } from "@/components/lami/panel/ask";
import { todayInSriLanka } from "@/lib/lami/day";
import type { Talk } from "@/lib/lami/manager";
import { special } from "@/lib/lami/occasions";
import { addDays } from "@/lib/lami/plan";
import { products, requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Ask Lami" };
export const maxDuration = 120;

export default async function AskPage() {
  const { shop, mine } = await requireShop("/ask");
  const [{ data }, items] = await Promise.all([mine.from("lami_talks").select("id, who, text, steps, at").order("at", { ascending: false }).limit(60), products(mine)]);
  const today = todayInSriLanka(), next = special(today, addDays(today, 45))[0];
  return <AskLami shop={shop.name} talk={((data as Talk[] | null) ?? []).reverse()} products={Object.fromEntries(items.map((p) => [p.id, p.name]))} next={next ? { en: next.en, si: next.si } : null} />;
}
