import type { Metadata } from "next";
import { BrainView } from "@/components/lami/panel/brain";
import { brainOf } from "@/lib/lami/manager";
import { lamiDb } from "@/lib/lami/db";
import { products, requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Lami's brain" };

export default async function BrainPage() {
  const { shop, mine } = await requireShop("/brain");
  const [brain, items, { data: faqs }, { data: left }, { data: missed }] = await Promise.all([
    brainOf(shop.id), products(mine), mine.from("lami_faqs").select("id, question, answer").eq("active", true).order("created_at", { ascending: false }).limit(100),
    lamiDb().rpc("lami_answers_left", { p_shop: shop.id }),
    mine.from("lami_chats").select("id, last_text, practice").eq("why", "no_answer").order("last_at", { ascending: false }).limit(5),
  ]);
  return <BrainView brain={brain} faqs={(faqs as { id: string; question: string; answer: string }[] | null) ?? []} left={typeof left === "number" ? left : brain.limit_answers} missed={(missed as { id: string; last_text: string }[] | null) ?? []} facts={{ products: items.length, withFacts: items.filter((p) => p.facts).length, about: Boolean(shop.about) }} />;
}
