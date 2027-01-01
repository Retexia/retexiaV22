import "server-only";

import { directed, lookFor, moreOf, type Answers, type Profile } from "./business";
import { lamiDb, type Shop } from "./db";
import { SIZES, TALL } from "./options";
import { sendToN8n } from "./send";
import { tasteOf, voteOf, weakLooks, type Look, type Taste } from "./taste";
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

/** What Lami learned from this shop's 👍 and 👎. From other shops he only learns which looks most people don't like. */
export async function tasteFor(shopId: string): Promise<Taste | null> {
  const votes = () => lamiDb().from("lami_jobs").select("shop_id, rating:result->rating, look:result->look, headline:result->headline").not("result->rating", "is", null).order("created_at", { ascending: false });
  const [mine, all] = await Promise.all([votes().eq("shop_id", shopId).limit(40), votes().limit(600)]);
  // Votes only steer the style: a post is still made when they can't be read.
  if (mine.error || all.error) console.error("[lami taste]", mine.error ?? all.error);
  type Row = { shop_id: string; rating: unknown; look: Look | null; headline: string | null };
  const own = ((mine.data as Row[] | null) ?? []).flatMap((r) => { const rating = voteOf(r.rating); return rating ? [{ rating, look: r.look, headline: r.headline ?? "" }] : []; });
  return tasteOf(own, weakLooks((all.data as Row[] | null) ?? []));
}

/** What the shop told Lami, so the art director has real details to work with. */
export async function moreFor(shop: Pick<Shop, "id" | "about">, style: string, post: Answers = {}): Promise<{ more?: ReturnType<typeof moreOf> & { taste?: Taste } }> {
  if (!directed(style, "Sinhala")) return {};
  const [{ data }, taste] = await Promise.all([lamiDb().from("lami_profiles").select("*").eq("shop_id", shop.id).maybeSingle(), tasteFor(shop.id)]);
  return { more: { ...moreOf(data as Profile | null, shop.about, style, post), ...(taste ? { taste } : {}) } };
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
