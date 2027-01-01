import type { Metadata } from "next";
import { BrainView } from "@/components/lami/panel/brain";
import { brainOf } from "@/lib/lami/manager";
import { lamiDb } from "@/lib/lami/db";
import { posts, products, requireShop } from "@/lib/lami/session";
import { tasteOf, voteOf, type Look } from "@/lib/lami/taste";

export const metadata: Metadata = { title: "Lami's brain" };

export default async function BrainPage() {
  const { shop, mine } = await requireShop("/brain");
  const [brain, items, { data: faqs }, { data: left }, { data: missed }, { data: votes }, made] = await Promise.all([
    brainOf(shop.id), products(mine), mine.from("lami_faqs").select("id, question, answer").eq("active", true).order("created_at", { ascending: false }).limit(100),
    lamiDb().rpc("lami_answers_left", { p_shop: shop.id }),
    mine.from("lami_chats").select("id, last_text, practice").eq("why", "no_answer").order("last_at", { ascending: false }).limit(5),
    mine.from("lami_jobs").select("post_id, rating:result->rating, look:result->look, path:result->path").not("result->rating", "is", null).order("created_at", { ascending: false }).limit(40), posts(mine, 200),
  ]);
  const said = ((votes as { post_id: string; rating: unknown; look: Look | null; path: string | null }[] | null) ?? []).flatMap((x) => { const rating = voteOf(x.rating); return rating ? [{ ...x, rating, headline: "" }] : []; }), taste = tasteOf(said);
  // A picture is shown only while it is still the post's picture.
  const shown = said.flatMap((x) => { const p = made.find((m) => m.id === x.post_id && m.picture_path && m.picture_path === x.path); return p ? [{ id: p.id, v: x.rating.v, name: p.headline || p.product_name, version: p.picture_path!.slice(-16, -4) }] : []; }).slice(0, 8);
  return <BrainView taste={{ loved: said.filter((x) => x.rating.v > 0).length, not: said.filter((x) => x.rating.v < 0).length, better: taste?.better ?? [], colours: taste?.colours ?? [], shown }} brain={brain} faqs={(faqs as { id: string; question: string; answer: string }[] | null) ?? []} left={typeof left === "number" ? left : brain.limit_answers} missed={(missed as { id: string; last_text: string }[] | null) ?? []} facts={{ products: items.length, withFacts: items.filter((p) => p.facts).length, about: Boolean(shop.about) }} />;
}
