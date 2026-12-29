import "server-only";

import { lamiDb } from "./db";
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

const MOOD: Record<string, string> = { offer: "Big offer", tip: "Warm and friendly", question: "Casual and funny", story: "Warm and friendly", occasion: "Warm and friendly", product: "Cool and premium" };
/** A planned idea becomes a real picture. The slot's own id is the click, so one idea is drawn once. */
export async function drawSlot(userId: string, shop: { id: string; post_language: string }, s: Slot) {
  if (!s.product_id) return { ok: false as const, problem: "no_product" };
  const r = await startJob(userId, {
    kind: "post", click: s.id, product_id: s.product_id, wish: s.idea.slice(0, 300), size: s.format === "post" ? SIZES[0].value : TALL, style: s.style, mood: MOOD[s.topic] ?? "Casual and funny",
    language: s.language ?? shop.post_language, headline: "", buyers: "",
  });
  if (r.ok) await lamiDb().from("lami_slots").update({ post_id: r.post, updated_at: new Date().toISOString() }).eq("id", s.id).eq("shop_id", shop.id);
  return r;
}
