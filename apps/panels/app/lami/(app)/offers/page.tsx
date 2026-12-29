import type { Metadata } from "next";
import { OffersView } from "@/components/lami/panel/offers";
import { todayInSriLanka } from "@/lib/lami/day";
import type { Campaign } from "@/lib/lami/manager";
import { special } from "@/lib/lami/occasions";
import { addDays } from "@/lib/lami/plan";
import { requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Offers and special days" };

export default async function OffersPage() {
  const { mine } = await requireShop("/offers");
  const today = todayInSriLanka();
  const { data } = await mine.from("lami_campaigns").select("*").order("starts", { ascending: false }).limit(100);
  return <OffersView today={today} list={(data as Campaign[] | null) ?? []} days={special(today, addDays(today, 120))} />;
}
