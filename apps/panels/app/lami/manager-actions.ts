"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DAY, line, long, myShop, safely, TIME, values, type Done } from "@/lib/lami/act";
import { answerChat, answerComment, doComment, say } from "@/lib/lami/answer";
import { talkPrompt } from "@/lib/lami/brain/prompts";
import { readTalk } from "@/lib/lami/brain/read";
import { FORMATS, TOPICS } from "@/lib/lami/brain/types";
import { houseLook } from "@/lib/lami/business";
import { lamiDb } from "@/lib/lami/db";
import { todayInSriLanka } from "@/lib/lami/day";
import { cleanPhoto, saveFile } from "@/lib/lami/files";
import { brainOf, event, factsOf, numbers, waiting, type Chat, type Slot, type Talk } from "@/lib/lami/manager";
import { LOOKS } from "@/lib/lami/options";
import { drawSlot } from "@/lib/lami/orders";
import { planWeek as makePlan, SLOT } from "@/lib/lami/plan";
import { think } from "@/lib/lami/think";

const fresh = () => revalidatePath("/lami", "layout");
const now = () => new Date().toISOString();
const id = z.uuid();
const words = (n: number, len: number) => z.array(line(len)).transform((l) => [...new Set(l.filter(Boolean))].slice(0, n));
/** An update that touched no row means: not this shop's, or already gone. */
async function one(q: PromiseLike<{ data: unknown[] | null; error: unknown }>, problem = "bad_order"): Promise<Done> {
  const { data, error } = await q;
  if (error) throw error;
  if (!data?.length) return { ok: false, problem };
  fresh();
  return { ok: true };
}

/* ------------------------------------------------------------- Lami's brain --- */

const brainSchema = z.object({
  tone: z.enum(["friendly", "funny", "polite", "premium"]), reply_length: z.enum(["short", "medium"]), emojis: z.boolean(), address: long(200), delivery: long(400), payment: long(300), returns: long(300),
  hours: z.object({ always: z.boolean(), from: TIME, to: TIME }), extra: long(1500), never_say: long(500), human_words: words(40, 60), replies: z.enum(["off", "suggest", "auto"]), comments: z.enum(["off", "suggest", "auto"]),
  take_orders: z.boolean(), comment_rules: z.object({ hide_phones: z.boolean(), hide_links: z.boolean(), hide_words: words(50, 60), hide_rude: z.boolean(), private: z.boolean(), first_comment: long(300) }),
  autopilot: z.enum(["off", "ask", "auto"]), posts_a_day: z.int().min(0).max(5), stories_a_day: z.int().min(0).max(5), post_times: z.array(TIME).min(1).max(5), story_times: z.array(TIME).min(1).max(5),
  mix: z.object({ product: z.int().min(0).max(100), offer: z.int().min(0).max(100), tip: z.int().min(0).max(100), question: z.int().min(0).max(100), story: z.int().min(0).max(100), occasion: z.int().min(0).max(100) }),
}).partial();

/** health_block is not here on purpose: health products stay off WhatsApp for every shop. */
export async function saveBrain(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const v = brainSchema.parse(input);
    if (!Object.keys(v).length) return { ok: true };
    const { error } = await lamiDb().from("lami_brains").upsert({ shop_id: shop.id, ...v, updated_at: now() }, { onConflict: "shop_id" });
    if (error) throw error;
    fresh();
    return { ok: true };
  });
}

const faqSchema = z.object({ question: line(300).pipe(z.string().min(2, "faq")), answer: long(800).pipe(z.string().min(1, "faq")) });
export async function teach(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const v = faqSchema.extend({ id: id.optional() }).parse(input), db = lamiDb();
    if (v.id) return one(db.from("lami_faqs").update({ question: v.question, answer: v.answer }).eq("id", v.id).eq("shop_id", shop.id).select("id"));
    const { count } = await db.from("lami_faqs").select("id", { count: "exact", head: true }).eq("shop_id", shop.id).eq("active", true);
    if ((count ?? 0) >= 100) return { ok: false, problem: "too_many" };
    const { error } = await db.from("lami_faqs").insert({ shop_id: shop.id, question: v.question, answer: v.answer });
    if (error) throw error;
    fresh();
    return { ok: true };
  });
}
export async function forget(faq: string): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    return one(lamiDb().from("lami_faqs").update({ active: false }).eq("id", id.parse(faq)).eq("shop_id", shop.id).select("id"));
  });
}

/* ----------------------------------------------------------------- practice --- */

/** The owner plays a customer. Nothing leaves Lami; the thinking is real. */
export async function practiceMessage(input: unknown): Promise<Done<{ chat: string }>> {
  return safely<{ chat: string }>(async () => {
    const { shop } = await myShop();
    const v = z.object({ channel: z.enum(["facebook", "instagram", "whatsapp"]), person: z.string().regex(/^practice-[0-9a-f-]{36}$/), text: long(1000).pipe(z.string().min(1, "empty")) }).parse(input);
    const { data, error } = await lamiDb().rpc("lami_receive", { p_shop: shop.id, p: { channel: v.channel, person: v.person, name: "Practice customer", text: v.text, practice: true } });
    if (error) throw error;
    const chat = (data as { chat: string }).chat;
    const r = await answerChat(shop.id, chat);
    fresh();
    return r.ok || r.problem === "thinking_busy" ? { ok: true, chat } : { ok: false, problem: r.problem ?? "" };
  });
}
export async function practiceComment(input: unknown): Promise<Done<{ id: string }>> {
  return safely<{ id: string }>(async () => {
    const { shop } = await myShop();
    const v = z.object({ channel: z.enum(["facebook", "instagram"]), text: long(1000).pipe(z.string().min(1, "empty")), post: long(600) }).parse(input);
    const { data, error } = await lamiDb().from("lami_comments").insert({ shop_id: shop.id, channel: v.channel, external_id: `practice-${randomUUID()}`, practice: true, author: "Practice customer", text: v.text, post_text: v.post }).select("id").single();
    if (error) throw error;
    const r = await answerComment(shop.id, data.id);
    fresh();
    return r.ok ? { ok: true, id: data.id } : { ok: false, problem: r.problem ?? "" };
  });
}

/* -------------------------------------------------------------------- inbox --- */

export async function writeReply(chat: string): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const r = await answerChat(shop.id, id.parse(chat), "write");
    fresh();
    return r.ok ? { ok: true } : { ok: false, problem: r.problem ?? "" };
  });
}

/** The owner's own message. Lami then stays quiet in this chat until the owner hands it back. */
export async function sendReply(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const v = z.object({ chat: id, text: long(2000).pipe(z.string().min(1, "empty")), from: z.enum(["owner", "lami"]) }).parse(input), db = lamiDb();
    const { data } = await db.from("lami_chats").select("id, channel, practice, window_until, lami_people(external_id)").eq("id", v.chat).eq("shop_id", shop.id).maybeSingle();
    const chat = data as unknown as (Pick<Chat, "id" | "channel" | "practice" | "window_until"> & { lami_people: { external_id: string } }) | null;
    if (!chat) return { ok: false, problem: "no_chat" };
    if (!chat.practice && (!chat.window_until || chat.window_until < now())) return { ok: false, problem: "too_late" };
    const r = await say(shop.id, chat, chat.lami_people.external_id, v.from, v.text);
    await db.from("lami_chats").update({ unread: 0, status: "open", why: "", ...(v.from === "owner" ? { paused: true } : {}) }).eq("id", chat.id);
    fresh();
    return r.ok ? { ok: true } : { ok: false, problem: r.problem ?? "" };
  });
}
export async function setChat(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const v = z.object({ chat: id, paused: z.boolean().optional(), status: z.enum(["open", "needs_you", "done"]).optional(), read: z.boolean().optional() }).parse(input);
    return one(lamiDb().from("lami_chats").update({ ...(v.paused === undefined ? {} : { paused: v.paused }), ...(v.status ? { status: v.status, ...(v.status === "needs_you" ? {} : { why: "" }) } : {}), ...(v.read || v.status === "done" ? { unread: 0 } : {}) }).eq("id", v.chat).eq("shop_id", shop.id).select("id"), "no_chat");
  });
}
export async function savePerson(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const { id: who, ...v } = z.object({ id, name: line(120), phone: line(30), address: line(400), note: long(1000), tags: words(12, 30) }).parse(input);
    return one(lamiDb().from("lami_people").update(v).eq("id", who).eq("shop_id", shop.id).select("id"));
  });
}

/* ----------------------------------------------------------------- comments --- */

export async function actOnComment(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const v = z.object({ id, what: z.enum(["reply", "hide", "nothing"]), reply: long(1000), private_text: long(1000) }).parse(input);
    if (v.what === "reply" && !v.reply) return { ok: false, problem: "empty" };
    const r = await doComment(shop.id, v.id, v.what, v.reply, v.private_text);
    fresh();
    return r.ok ? { ok: true } : { ok: false, problem: r.problem ?? "" };
  });
}

/* ------------------------------------------------------------------- orders --- */

const orderSchema = z.object({ product_id: z.uuid("no_product"), qty: z.int().min(1).max(999), name: line(120).pipe(z.string().min(1, "name")), phone: line(30).pipe(z.string().min(9, "phone")), address: line(400), note: long(500) });
export async function addOrder(input: unknown): Promise<Done<{ number: number }>> {
  return safely<{ number: number }>(async () => {
    const { shop } = await myShop();
    const v = orderSchema.extend({ chat_id: id.optional() }).parse(input);
    const { data, error } = await lamiDb().rpc("lami_order", { p_shop: shop.id, p: { ...v, taken_by: "owner" } });
    if (error) throw error;
    fresh();
    return { ok: true, number: (data as { number: number }).number };
  });
}
export async function setOrder(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const { id: order, ...v } = z.object({ id, status: z.enum(["new", "confirmed", "packed", "sent", "delivered", "cancelled"]).optional(), qty: z.int().min(1).max(999).optional(), name: line(120).optional(), phone: line(30).optional(), address: line(400).optional(), note: long(500).optional() }).parse(input);
    return one(lamiDb().from("lami_orders").update({ ...v, updated_at: now() }).eq("id", order).eq("shop_id", shop.id).select("id"));
  });
}

/* ----------------------------------------------------------------- playlist --- */

export async function planWeek(wish = ""): Promise<Done<{ made: number }>> {
  return safely<{ made: number }>(async () => {
    const { shop } = await myShop();
    const r = await makePlan(shop, long(300).parse(wish));
    fresh();
    return r;
  });
}
const slotSchema = z.object({ day: DAY, time: TIME, format: z.enum(FORMATS), topic: z.enum(TOPICS), title: line(120).pipe(z.string().min(1, "title")), idea: long(600), product_id: id.nullable(), style: z.enum(values(LOOKS)), language: z.enum(["Sinhala", "English"]).nullable() });
export async function saveSlot(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop, mine } = await myShop();
    const { id: slot, ...v } = slotSchema.extend({ id: id.optional() }).parse(input), db = lamiDb();
    if (v.day < todayInSriLanka()) return { ok: false, problem: "past" };
    if (v.product_id && !(await mine.from("lami_products").select("id").eq("id", v.product_id).maybeSingle()).data) return { ok: false, problem: "no_product" };
    if (slot) return one(db.from("lami_slots").update({ ...v, updated_at: now() }).eq("id", slot).eq("shop_id", shop.id).in("status", ["planned", "approved", "failed"]).select("id"));
    const { error } = await db.from("lami_slots").insert({ shop_id: shop.id, ...v, made_by: "owner" });
    if (error) throw error;
    fresh();
    return { ok: true };
  });
}
export async function moveSlot(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const v = z.object({ id, day: DAY, time: TIME.optional() }).parse(input), db = lamiDb();
    if (v.day < todayInSriLanka()) return { ok: false, problem: "past" };
    const { data, error } = await db.from("lami_slots").update({ day: v.day, ...(v.time ? { time: v.time } : {}), updated_at: now() }).eq("id", v.id).eq("shop_id", shop.id).in("status", ["planned", "approved", "failed"]).select("post_id, status");
    if (error) throw error;
    if (!data?.length) return { ok: false, problem: "bad_order" };
    if (data[0]!.post_id && data[0]!.status === "approved") await db.from("lami_posts").update({ day: v.day }).eq("id", data[0]!.post_id).eq("shop_id", shop.id);
    fresh();
    return { ok: true };
  });
}
/** Taken out of the playlist, not deleted. A finished picture stays in "Your posts". */
export async function skipSlot(slot: string): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    return one(lamiDb().from("lami_slots").update({ status: "skipped", post_id: null, updated_at: now() }).eq("id", id.parse(slot)).eq("shop_id", shop.id).in("status", ["planned", "approved", "failed"]).select("id"));
  });
}
export async function designSlot(slot: string): Promise<Done<{ post: string }>> {
  return safely<{ post: string }>(async () => {
    const { shop, userId } = await myShop();
    const { data } = await lamiDb().from("lami_slots").select(SLOT).eq("id", id.parse(slot)).eq("shop_id", shop.id).eq("status", "planned").maybeSingle();
    if (!data) return { ok: false, problem: "bad_order" };
    const s = data as Slot;
    if (s.post_id) return { ok: true, post: s.post_id };
    const r = await drawSlot(userId, shop, s);
    fresh();
    return r.ok ? { ok: true, post: r.post } : r;
  });
}

/* -------------------------------------------------------- offers and photos --- */

const campaignSchema = z.object({ name: line(80).pipe(z.string().min(1, "title")), occasion: line(80).nullable(), offer: long(300), starts: DAY, ends: DAY }).refine((v) => v.ends >= v.starts, { message: "dates" });
export async function addCampaign(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const { error } = await lamiDb().from("lami_campaigns").insert({ shop_id: shop.id, ...campaignSchema.parse(input) });
    if (error) throw error;
    fresh();
    return { ok: true };
  });
}
export async function stopCampaign(campaign: string): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    return one(lamiDb().from("lami_campaigns").update({ active: false }).eq("id", id.parse(campaign)).eq("shop_id", shop.id).select("id"));
  });
}
export async function addPhoto(form: FormData): Promise<Done> {
  return safely(async () => {
    const { shop, mine } = await myShop();
    const file = form.get("file");
    if (!(file instanceof File)) return { ok: false, problem: "photo" };
    const { count } = await mine.from("lami_media").select("id", { count: "exact", head: true }).eq("hidden", false);
    if ((count ?? 0) >= 300) return { ok: false, problem: "too_many" };
    const photo = await cleanPhoto(file, true);
    if (typeof photo === "string") return { ok: false, problem: photo };
    const path = `${shop.id}/library/${randomUUID()}.${photo.ext}`;
    await saveFile(path, photo.bytes, photo.type);
    const { error } = await lamiDb().from("lami_media").insert({ shop_id: shop.id, path, note: String(form.get("note") ?? "").trim().slice(0, 200) });
    if (error) throw error;
    fresh();
    return { ok: true };
  });
}
export async function photoToProduct(input: unknown): Promise<Done<{ id: string }>> {
  return safely<{ id: string }>(async () => {
    const { shop, mine } = await myShop();
    const v = z.object({ photo: id, name: line(80).pipe(z.string().min(1, "name")), price: line(20), facts: long(400) }).parse(input);
    const { data: photo } = await mine.from("lami_media").select("path").eq("id", v.photo).eq("hidden", false).maybeSingle();
    if (!photo) return { ok: false, problem: "photo" };
    const { data, error } = await lamiDb().from("lami_products").insert({ shop_id: shop.id, name: v.name, price: v.price, facts: v.facts, photo_path: photo.path }).select("id").single();
    if (error) throw error;
    fresh();
    return { ok: true, id: data.id };
  });
}
export async function hidePhoto(photo: string): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    return one(lamiDb().from("lami_media").update({ hidden: true }).eq("id", id.parse(photo)).eq("shop_id", shop.id).select("id"));
  });
}

/* ---------------------------------------------------------- talk with Lami --- */

export async function talk(text: string): Promise<Done> {
  return safely<object>(async (): Promise<Done> => {
    const { shop } = await myShop(), db = lamiDb();
    const said = long(1500).pipe(z.string().min(1, "empty")).parse(text);
    const { error } = await db.from("lami_talks").insert({ shop_id: shop.id, who: "owner", text: said });
    if (error) throw error;
    const [f, n, w, { data: before }, { data: lines }] = await Promise.all([
      factsOf(shop), numbers(shop.id), waiting(shop.id),
      db.from("lami_talks").select("who, text").eq("shop_id", shop.id).order("at", { ascending: false }).limit(12),
      db.from("lami_channels").select("kind").eq("shop_id", shop.id).eq("status", "connected"),
    ]);
    const { days: _days, ...sums } = n;
    void _days;
    const t = await think(shop.id, "talk", talkPrompt({ ...f, today: todayInSriLanka(), numbers: sums, waiting: w, connected: (lines ?? []).map((l) => l.kind as string), talk: ((before as Talk[] | null) ?? []).reverse(), language: shop.ui_language }));
    const r = t.ok ? readTalk(t.text) : null;
    fresh();
    if (!r) return { ok: false, problem: t.ok ? "no_thinking" : t.problem };
    const { error: e2 } = await db.from("lami_talks").insert({ shop_id: shop.id, who: "lami", text: r.text, steps: r.steps });
    if (e2) throw e2;
    fresh();
    return { ok: true };
  });
}

/** The owner pressed yes on one of Lami's steps. Each step runs once. */
export async function doStep(talkId: string, n: number): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop(), db = lamiDb();
    const { data } = await db.from("lami_talks").select("id, who, text, steps, at").eq("id", id.parse(talkId)).eq("shop_id", shop.id).eq("who", "lami").maybeSingle();
    const steps = (data as Talk | null)?.steps ?? [], step = steps[z.int().min(0).max(9).parse(n)];
    if (!step || step.done) return { ok: false, problem: "bad_order" };
    let r: Done = { ok: true };
    if (step.do === "plan_week") r = await makePlan(shop);
    else if (step.do === "teach") r = await teach({ question: step.question, answer: step.answer });
    else if (step.do === "campaign") r = await addCampaign({ name: step.name, occasion: null, offer: step.offer, starts: step.starts, ends: step.ends });
    else if (step.do === "set") r = await saveBrain({ [step.key]: step.value });
    else if (step.do === "add_slot") {
      const b = await brainOf(shop.id);
      r = await saveSlot({ ...step.slot, why: undefined, time: (step.slot.format === "story" ? b.story_times : b.post_times)[0] ?? "18:30", style: houseLook(shop.style, [], shop.post_language), language: null });
    }
    if (!r.ok) return r;
    await db.from("lami_talks").update({ steps: steps.map((s, i) => (i === n ? { ...s, done: true } : s)) }).eq("id", talkId);
    await event(shop.id, "step", { do: step.do });
    fresh();
    return { ok: true };
  });
}
