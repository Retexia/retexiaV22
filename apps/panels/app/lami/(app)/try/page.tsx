import type { Metadata } from "next";
import { TryLami } from "@/components/lami/panel/try";
import type { Channel } from "@/lib/lami/brain/types";
import type { Chat, Message, Order } from "@/lib/lami/manager";
import { products, requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Test Lami" };
export const maxDuration = 120;

export default async function TryPage({ searchParams }: { searchParams: Promise<{ on?: string; chat?: string }> }) {
  const { shop, mine } = await requireShop("/try");
  const [q, items] = await Promise.all([searchParams, products(mine)]);
  const channel = (["whatsapp", "facebook", "instagram"].includes(q.on ?? "") ? q.on : "whatsapp") as Channel;
  const { data } = q.chat && /^[0-9a-f-]{36}$/.test(q.chat) ? await mine.from("lami_chats").select("*, lami_people(external_id)").eq("id", q.chat).eq("practice", true).maybeSingle() : { data: null };
  const chat = data as unknown as (Chat & { lami_people: { external_id: string } }) | null;
  const [{ data: lines }, { data: orders }] = chat ? await Promise.all([mine.from("lami_messages").select("id, who, text, kind, state, problem, at").eq("chat_id", chat.id).order("at").limit(200), mine.from("lami_orders").select("*").eq("chat_id", chat.id).order("created_at", { ascending: false }).limit(3)]) : [{ data: null }, { data: null }];
  return <TryLami key={channel} shop={{ name: shop.name, logo: Boolean(shop.logo_path) }} channel={chat?.channel ?? channel} chat={chat} person={chat?.lami_people.external_id ?? null} messages={(lines as Message[] | null) ?? []} orders={(orders as Order[] | null) ?? []} product={items[0]?.name ?? ""} />;
}
