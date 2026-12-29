import "server-only";

import { cache } from "react";
import type { Facts } from "./brain/guard";
import { defaultBrain, type Brain, type BrainProduct, type Channel, type Faq, type Format, type Step, type Topic } from "./brain/types";
import { lamiDb, type Shop } from "./db";
import { todayInSriLanka } from "./day";

export type Slot = { id: string; day: string; time: string; format: Format; topic: Topic; title: string; idea: string; why: string; product_id: string | null; campaign_id: string | null; style: string; language: "Sinhala" | "English" | null; post_id: string | null; status: "planned" | "approved" | "posted" | "skipped" | "failed"; problem: string | null; made_by: "lami" | "owner" };
export type Person = { id: string; channel: Channel; practice: boolean; name: string; phone: string; address: string; language: string | null; tags: string[]; note: string; created_at: string; last_at: string };
export type Chat = { id: string; person_id: string; channel: Channel; practice: boolean; status: "open" | "needs_you" | "done"; why: string; paused: boolean; unread: number; last_text: string; last_from: string; last_at: string; window_until: string | null; product_id: string | null; intent: string | null; heat: number; memo: string; draft: { text: string; why?: string } | null };
export type Message = { id: string; who: "customer" | "lami" | "owner" | "note"; text: string; kind: string; state: string; problem: string | null; at: string };
export type Comment = { id: string; channel: "facebook" | "instagram"; practice: boolean; post_text: string; author: string; text: string; mood: "good" | "question" | "neutral" | "bad" | "spam" | null; action: "waiting" | "suggested" | "replied" | "hidden" | "needs_you" | "nothing"; reply: string; private_text: string; reason: string; problem: string | null; at: string; acted_at: string | null };
export type Order = { id: string; number: number; person_id: string | null; chat_id: string | null; practice: boolean; product_id: string | null; product_name: string; price: string; qty: number; name: string; phone: string; address: string; note: string; status: "new" | "confirmed" | "packed" | "sent" | "delivered" | "cancelled"; taken_by: "lami" | "owner"; created_at: string };
export type Campaign = { id: string; name: string; occasion: string | null; offer: string; starts: string; ends: string; active: boolean };
export type Talk = { id: string; who: "owner" | "lami"; text: string; steps: (Step & { done?: boolean })[]; at: string };
export type ChannelRow = { id: string; kind: Channel; external_id: string; name: string; status: "connected" | "reconnect" | "off"; connected_at: string };
export type Numbers = { days: { day: string; messages: number; answers: number; orders: number }[]; messages: number; by_lami: number; by_owner: number; chats: number; orders: number; comments: number; comments_answered: number; comments_hidden: number; posts: number; videos: number; cost_pictures: number; cost_thinking: number };
export type Waiting = { inbox: number; comments: number; orders: number; posts: number };

/** A shop's own brain, with good starting values for anything not chosen yet. */
export const brainOf = cache(async (shopId: string): Promise<Brain> => {
  const { data } = await lamiDb().from("lami_brains").select("*").eq("shop_id", shopId).maybeSingle();
  const d = defaultBrain(shopId);
  return data ? { ...d, ...data, comment_rules: { ...d.comment_rules, ...data.comment_rules }, hours: { ...d.hours, ...data.hours }, mix: { ...d.mix, ...data.mix } } : d;
});

export async function offersOn(shopId: string, day = todayInSriLanka()): Promise<string[]> {
  const { data } = await lamiDb().from("lami_campaigns").select("name, offer, starts, ends").eq("shop_id", shopId).eq("active", true).neq("offer", "").lte("starts", day).gte("ends", day).limit(10);
  return ((data as Pick<Campaign, "name" | "offer" | "ends">[] | null) ?? []).map((c) => `${c.name}: ${c.offer} (until ${c.ends})`);
}

/** Everything Lami may use when he writes for this shop. */
export async function factsOf(shop: Pick<Shop, "id" | "name" | "about" | "phone">): Promise<Facts & { offers: string[] }> {
  const db = lamiDb();
  const [brain, { data: products }, { data: faqs }, offers] = await Promise.all([
    brainOf(shop.id),
    db.from("lami_products").select("id, name, price, facts").eq("shop_id", shop.id).eq("hidden", false).order("created_at", { ascending: false }).limit(60),
    db.from("lami_faqs").select("question, answer").eq("shop_id", shop.id).eq("active", true).order("created_at", { ascending: false }).limit(60),
    offersOn(shop.id),
  ]);
  return { shop: { name: shop.name, about: shop.about, phone: shop.phone }, brain, products: (products as BrainProduct[] | null) ?? [], faqs: (faqs as Faq[] | null) ?? [], offers };
}

export const shopById = async (id: string) => ((await lamiDb().from("lami_shops").select("*").eq("id", id).maybeSingle()).data as Shop | null) ?? null;

export async function numbers(shopId: string, days = 30): Promise<Numbers> {
  const { data, error } = await lamiDb().rpc("lami_numbers", { p_shop: shopId, p_days: days });
  if (error) throw error;
  return data as Numbers;
}
export async function waiting(shopId: string): Promise<Waiting> {
  const { data } = await lamiDb().rpc("lami_waiting", { p_shop: shopId });
  return (data as Waiting | null) ?? { inbox: 0, comments: 0, orders: 0, posts: 0 };
}

/** One line in "Activity". Never stops the work it belongs to. */
export async function event(shopId: string, what: string, details: Record<string, unknown> = {}) {
  const { error } = await lamiDb().from("lami_events").insert({ shop_id: shopId, what, details });
  if (error) console.error("[lami event]", what, error.message);
}
