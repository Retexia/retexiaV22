import "server-only";

import { designOf, lookFor, moreOf, type Answers, type Profile } from "./business";
import { lamiDb, type Shop } from "./db";
import { SIZES, TALL } from "./options";
import { sendToN8n } from "./send";
import type { Slot } from "./manager";

export async function startJob(userId: string, order: Record<string, unknown>): Promise<{ ok: true; post: string; fresh: boolean } | { ok: false; problem: string }> {
  const { data, error } = await lamiDb().rpc("lami_start", { p_user: userId, p_order: order });
  if (error) throw error;
  const r = data as { ok: boolean; new?: boolean; job_id?: string; post_id?: string; reason?: string };
  if (!r.ok || !r.job_id || !r.post_id) return { ok: false, problem: r.reason ?? "bad_order" };
  // The same click again (double tap, slow internet): the order is already with n8n.
  if (r.new) await sendToN8n(r.job_id, order.kind === "video" ? "video" : "post");
  return { ok: true, post: r.post_id, fresh: r.new === true };
}

/** For a detailed design: what the shop told Lami, so the writer has real details to work with. */
export async function moreFor(shop: Pick<Shop, "id" | "about">, style: string, post: Answers = {}): Promise<{ more?: ReturnType<typeof moreOf> }> {
  if (!designOf(style)) return {};
  const { data } = await lamiDb().from("lami_profiles").select("*").eq("shop_id", shop.id).maybeSingle();
  return { more: moreOf(data as Profile | null, shop.about, style, post) };
}

const MOOD: Record<string, string> = { offer: "Big offer", tip: "Warm and friendly", question: "Casual and funny", story: "Warm and friendly", occasion: "Warm and friendly", product: "Cool and premium" };
/** A planned idea becomes a real picture. The slot's own id is the click, so one idea is drawn once. */
export async function drawSlot(userId: string, shop: Pick<Shop, "id" | "about" | "post_language">, s: Slot) {
  if (!s.product_id) return { ok: false as const, problem: "no_product" };
  const language = s.language ?? shop.post_language, style = lookFor(s.style, language);
  const r = await startJob(userId, {
    kind: "post", click: s.id, product_id: s.product_id, wish: s.idea.slice(0, 300), size: s.format === "post" ? SIZES[0].value : TALL, style, ...(await moreFor(shop, style)), mood: MOOD[s.topic] ?? "Casual and funny",
    language, headline: "", buyers: "",
  });
  if (r.ok) await lamiDb().from("lami_slots").update({ post_id: r.post, updated_at: new Date().toISOString() }).eq("id", s.id).eq("shop_id", shop.id);
  return r;
}
