"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { lamiDb } from "@/lib/lami/db";
import { todayInSriLanka } from "@/lib/lami/day";
import { cleanPhoto, coloursOf, saveFile } from "@/lib/lami/files";
import { ASK_KEYS, ASKS, asksFor, BUYER_KEYS, deliveryLine, designOf, DESIGNS, directed, GOAL_KEYS, houseLook, KIND_KEYS, KINDS, PLAIN, type Answers, type AskKey } from "@/lib/lami/business";
import { LANG_COOKIE, pageLang } from "@/lib/lami/lang";
import { line, long, me, myShop, safely, values, type Done } from "@/lib/lami/act";
import { brainOf, event } from "@/lib/lami/manager";
import { ENERGIES, LANGUAGES, MOODS, MOTIONS, LOOKS, MUSIC, SIZES, TALL } from "@/lib/lami/options";
import { moreFor, startJob, tasteFor } from "@/lib/lami/orders";
import { whyKeys, type Look } from "@/lib/lami/taste";
import { getLami, profileOf } from "@/lib/lami/session";

/* ------------------------------------------------------------------ the shop --- */

const shopSchema = z.object({
  name: line(80).pipe(z.string().min(1, "shopName")),
  about: line(300),
  phone: line(30).pipe(z.string().min(6, "phone")),
  post_language: z.enum(LANGUAGES),
});

export async function saveShop(input: unknown): Promise<Done> {
  return safely(async () => {
    const { userId, shop } = await me();
    const v = shopSchema.parse(input);
    const db = lamiDb();
    const { error } = shop
      ? await db.from("lami_shops").update({ ...v, updated_at: new Date().toISOString() }).eq("id", shop.id).eq("owner_id", userId)
      : await db.from("lami_shops").insert({ ...v, owner_id: userId, ui_language: await pageLang() }); // the language they chose on the first page
    if (error) throw error;
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

const settingsSchema = shopSchema.extend({ style: z.enum(values(LOOKS)), rules: long(500), ui_language: z.enum(["en", "si"]) }).partial();

export async function saveSettings(input: unknown): Promise<Done> {
  return safely(async () => {
    const { userId, shop, mine } = await myShop();
    const v = settingsSchema.parse(input), language = v.post_language ?? shop.post_language, picked = (await profileOf(mine))?.designs ?? [];
    // Sinhala posts get a new look every time once designs are picked; English posts keep a simple look for now.
    v.style = houseLook(v.style ?? shop.style, picked, language);
    const { error } = await lamiDb().from("lami_shops").update({ ...v, updated_at: new Date().toISOString() }).eq("id", shop.id).eq("owner_id", userId);
    if (error) throw error;
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

/** Answers are short lines. Only known questions are kept, and an empty answer takes the old one away. */
const answersSchema = z.partialRecord(z.enum([...ASK_KEYS, ...PLAIN]), long(600));
const profileSchema = z.object({
  kind: z.enum(KIND_KEYS), goal: z.enum(GOAL_KEYS), buyers: z.array(z.enum(BUYER_KEYS)).max(8), answers: answersSchema,
  about: line(300), colours: z.array(z.string().regex(/^#[0-9a-f]{6}$/i, "bad_order")).max(2), designs: z.array(z.enum(values(DESIGNS))).max(2),
}).partial();

async function keepProfile(shopId: string, v: Omit<z.infer<typeof profileSchema>, "about">) {
  const db = lamiDb(), { data } = await db.from("lami_profiles").select("answers").eq("shop_id", shopId).maybeSingle();
  const answers = Object.fromEntries(Object.entries({ ...((data?.answers as Answers | undefined) ?? {}), ...v.answers }).filter(([, x]) => x));
  const { error } = await db.from("lami_profiles").upsert({ shop_id: shopId, ...v, answers, updated_at: new Date().toISOString() }, { onConflict: "shop_id" });
  if (error) throw error;
}

/** One step of the setup questions. Every step is saved by itself, so people can leave and come back. */
export async function saveProfile(input: unknown): Promise<Done> {
  return safely(async () => {
    const { userId, shop } = await myShop();
    const { about, ...v } = profileSchema.parse(input);
    if (v.designs && new Set(v.designs).size !== v.designs.length) return { ok: false, problem: "bad_order" };
    await keepProfile(shop.id, v);
    if (about !== undefined) {
      const { error } = await lamiDb().from("lami_shops").update({ about, updated_at: new Date().toISOString() }).eq("id", shop.id).eq("owner_id", userId);
      if (error) throw error;
    }
    if (v.designs && shop.ready) await lamiDb().from("lami_shops").update({ style: houseLook(shop.style, v.designs, shop.post_language), updated_at: new Date().toISOString() }).eq("id", shop.id).eq("owner_id", userId);
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

/** The same answers help Lami when he talks to customers. Only empty places are filled: what the owner wrote there stays. */
async function tellBrain(shopId: string, kind: keyof typeof KINDS, a: Answers) {
  const db = lamiDb(), { data } = await db.from("lami_brains").select("address, delivery, extra").eq("shop_id", shopId).maybeSingle();
  const say = (k: AskKey) => (a[k] ? `${ASKS[k].say}: ${a[k]!.split("\n").filter(Boolean).join("; ")}` : "");
  const line = deliveryLine(a), delivery = a.delivery === "no" ? "No delivery." : line ? `${line[0]}${line.slice(1).toLowerCase().replace("rs.", "Rs")}.` : "";
  const next = { address: (a.address ?? "").replace(/\s+/g, " ").slice(0, 200), delivery, extra: (KINDS[kind].asks as readonly AskKey[]).map(say).filter(Boolean).join("\n").slice(0, 1500) };
  const fill = Object.fromEntries(Object.entries(next).filter(([k, v]) => v && !data?.[k as keyof typeof data]));
  if (!Object.keys(fill).length) return;
  const { error } = await db.from("lami_brains").upsert({ shop_id: shopId, ...fill, updated_at: new Date().toISOString() }, { onConflict: "shop_id" });
  if (error) throw error;
}

export async function finishSetup(): Promise<Done> {
  return safely(async () => {
    const { userId, shop, mine } = await myShop();
    const profile = await profileOf(mine);
    if (!profile) return { ok: false, problem: "bad_order" };
    const chosen = houseLook(shop.style, profile.designs, shop.post_language);
    if (!shop.name || !shop.phone) return { ok: false, problem: "shopName" };
    const { count } = await mine.from("lami_products").select("id", { count: "exact", head: true });
    if (!count) return { ok: false, problem: "no_product" };
    const { error } = await lamiDb().from("lami_shops").update({ style: chosen, ready: true, updated_at: new Date().toISOString() }).eq("id", shop.id).eq("owner_id", userId);
    if (error) throw error;
    await tellBrain(shop.id, profile.kind, profile.answers);
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

export async function saveLogo(form: FormData): Promise<Done<{ colours: string[] }>> {
  return safely<{ colours: string[] }>(async () => {
    const { userId, shop } = await myShop();
    const file = form.get("file");
    if (!(file instanceof File)) return { ok: false, problem: "photo" };
    const photo = await cleanPhoto(file, true);
    if (typeof photo === "string") return { ok: false, problem: photo };
    const path = `${shop.id}/logo/${randomUUID()}.${photo.ext}`;
    await saveFile(path, photo.bytes, photo.type);
    const { error } = await lamiDb().from("lami_shops").update({ logo_path: path, updated_at: new Date().toISOString() }).eq("id", shop.id).eq("owner_id", userId);
    if (error) throw error;
    revalidatePath("/lami", "layout");
    return { ok: true, colours: await coloursOf(photo.bytes).catch(() => []) };
  });
}

/* ------------------------------------------------------------------ products --- */

const productSchema = z.object({ name: line(80).pipe(z.string().min(1, "name")), price: line(20), facts: long(400) });

export async function addProduct(form: FormData): Promise<Done<{ id: string }>> {
  return safely<{ id: string }>(async () => {
    const { shop, mine } = await myShop();
    const v = productSchema.parse({ name: form.get("name") ?? "", price: form.get("price") ?? "", facts: form.get("facts") ?? "" });
    const file = form.get("file");
    if (!(file instanceof File)) return { ok: false, problem: "photo" };
    const { count } = await mine.from("lami_products").select("id", { count: "exact", head: true }).eq("hidden", false);
    if ((count ?? 0) >= 200) return { ok: false, problem: "bad_order" };
    const photo = await cleanPhoto(file, true);
    if (typeof photo === "string") return { ok: false, problem: photo };
    const id = randomUUID();
    const path = `${shop.id}/products/${id}.${photo.ext}`;
    await saveFile(path, photo.bytes, photo.type);
    const { error } = await lamiDb().from("lami_products").insert({ ...v, id, shop_id: shop.id, photo_path: path });
    if (error) throw error;
    revalidatePath("/lami", "layout");
    return { ok: true, id };
  });
}

export async function saveProduct(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const { id, ...v } = productSchema.extend({ id: z.uuid() }).parse(input);
    const { error } = await lamiDb().from("lami_products").update(v).eq("id", id).eq("shop_id", shop.id);
    if (error) throw error;
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

/** The owner's own words under a post. */
export async function saveCaption(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const v = z.object({ id: z.uuid(), caption: long(2200) }).parse(input);
    const { error } = await lamiDb().from("lami_posts").update({ caption: v.caption, updated_at: new Date().toISOString() }).eq("id", v.id).eq("shop_id", shop.id);
    if (error) throw error;
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

/** Hidden, not deleted: old posts keep their product. */
export async function hideProduct(id: string): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const { error } = await lamiDb().from("lami_products").update({ hidden: true }).eq("id", z.uuid().parse(id)).eq("shop_id", shop.id);
    if (error) throw error;
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

/* -------------------------------------------------------------------- orders --- */

async function start(userId: string, order: Record<string, unknown>): Promise<Done<{ post: string }>> {
  const r = await startJob(userId, order);
  if (!r.ok) return r;
  revalidatePath("/lami", "layout");
  return { ok: true, post: r.post };
}

const postSchema = z.object({
  click: z.uuid(),
  product_id: z.uuid("no_product"),
  wish: long(300),
  size: z.enum(values(SIZES)),
  style: z.enum(values(LOOKS)),
  mood: z.enum(values(MOODS)),
  language: z.enum(LANGUAGES),
  headline: line(80),
  buyers: line(80),
  details: answersSchema.default({}),
});

export async function makePost(input: unknown): Promise<Done<{ post: string }>> {
  return safely(async () => {
    const { userId, shop, mine } = await myShop();
    const { details, ...v } = postSchema.parse(input);
    if (designOf(v.style) && v.language !== "Sinhala") return { ok: false, problem: "design_sinhala" };
    if (!directed(v.style, v.language)) return start(userId, { kind: "post", ...v });
    // Only the questions this look has for this kind of business. New answers are remembered for the next post.
    const asks = asksFor(v.style, (await profileOf(mine))?.kind ?? "other"), told = Object.fromEntries(Object.entries(details).filter(([k]) => asks.includes(k as AskKey))) as Answers;
    if (Object.keys(told).length) await keepProfile(shop.id, { answers: told });
    return start(userId, { kind: "post", ...v, ...(await moreFor(shop, v.style, told)) });
  });
}

const CHANGES = {
  redo: {},
  simple: { style: "Clean and minimal", change: "Fewer things in the picture. One big product, few words and a lot of empty space." },
  detailed: { style: "Full and detailed", change: "More to look at: more details around the product, but every word easy to read." },
} as const;

export async function redoPost(input: unknown): Promise<Done<{ post: string }>> {
  return safely(async () => {
    const { userId, shop, mine } = await myShop();
    const v = z.object({ click: z.uuid(), post: z.uuid(), how: z.enum(["redo", "simple", "detailed"]), tell: long(200).default("") }).parse(input);
    // Same wish, feeling and language as the first time.
    const { data } = await mine.from("lami_jobs").select("request").eq("post_id", v.post).in("kind", ["post", "redo"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const before = { ...((data?.request as Record<string, unknown> | undefined) ?? {}) };
    delete before.change;
    delete before.product_id;
    const { change } = CHANGES[v.how] as { change?: string }, style = String(before.style ?? ""), art = directed(style, String(before.language ?? ""));
    const how = art ? { change } : (CHANGES[v.how] as { style?: string; change?: string });
    if (art) {
      // The owner's own words change this post and keep its look. Without words it is a completely new look.
      const more = (before.more as Record<string, unknown> | undefined) ?? (await moreFor(shop, style)).more ?? {}, { data: now } = await mine.from("lami_posts").select("headline").eq("id", v.post).maybeSingle();
      before.more = { ...more, taste: await tasteFor(shop.id), again: v.tell.trim() || v.how !== "redo" ? ((now as { headline: string } | null)?.headline ?? "") : "" };
    }
    return start(userId, { ...before, ...how, change: [v.tell, how.change].filter(Boolean).join(" ").slice(0, 480), kind: "redo", click: v.click, post_id: v.post });
  });
}

export async function makeVideo(input: unknown): Promise<Done<{ post: string }>> {
  return safely(async () => {
    const { userId } = await myShop();
    const v = z.object({ click: z.uuid(), post: z.uuid(), motion: z.enum(values(MOTIONS)), energy: z.enum(values(ENERGIES)), music: z.enum(values(MUSIC)), wish: long(200) }).parse(input);
    return start(userId, { kind: "video", click: v.click, post_id: v.post, motion: v.motion, energy: v.energy, music: v.music, wish: v.wish, length: "5 seconds", quality: "Test (cheap, not sharp)" });
  });
}

/* -------------------------------------------------------------------- votes --- */

/** 👍 or 👎 on the picture that is on the page now. It is kept with that picture, so a new try starts without a vote. */
export async function ratePost(input: unknown): Promise<Done> {
  return safely(async () => {
    const { shop, mine } = await myShop();
    const v = z.object({ post: z.uuid(), v: z.union([z.literal(1), z.literal(-1), z.literal(0)]), why: z.array(z.string().max(20)).max(10).default([]) }).parse(input);
    const { data } = await mine.from("lami_jobs").select("id, result").eq("post_id", v.post).eq("step", "done").in("kind", ["post", "redo"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const job = data as { id: string; result: Record<string, unknown> } | null;
    if (!job) return { ok: false, problem: "no_post" };
    const result = { ...job.result };
    if (!v.v) delete result.rating;
    else {
      result.rating = { v: v.v, why: whyKeys(v.v).filter((k) => v.why.includes(k)), at: new Date().toISOString() };
      // Pictures made before votes existed: their look is still in Lami's memory.
      if (!result.look && result.headline) {
        const { data: old } = await lamiDb().from("lami_memory").select("item").eq("shop_id", shop.id).eq("kind", "picture").order("id", { ascending: false }).limit(10);
        const found = ((old as { item: { headline?: string; way?: string; look?: Look } }[] | null) ?? []).find((x) => x.item.headline === result.headline)?.item;
        if (found) result.look = found.look ?? (found.way ? { world: found.way } : null);
      }
    }
    const { error } = await lamiDb().from("lami_jobs").update({ result }).eq("id", job.id).eq("shop_id", shop.id);
    if (error) throw error;
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

/* ------------------------------------------------------------------ approval --- */

/** An approved post always has its place in the playlist: its planned one, or a new one. */
async function intoPlaylist(shopId: string, p: { id: string; size: string; headline: string; product_id: string | null; product_name: string; video_path: string | null }, day: string) {
  const db = lamiDb(), now = new Date().toISOString();
  const { data } = await db.from("lami_slots").update({ status: "approved", day, problem: null, updated_at: now }).eq("post_id", p.id).eq("shop_id", shopId).select("id");
  if (data?.length) return;
  const format = p.size !== TALL ? "post" : p.video_path ? "reel" : "story", b = await brainOf(shopId);
  const { error } = await db.from("lami_slots").insert({ shop_id: shopId, day, time: (format === "story" ? b.story_times : b.post_times)[0] ?? "18:30", format, title: (p.headline || p.product_name).slice(0, 120), product_id: p.product_id, post_id: p.id, status: "approved", made_by: "owner" });
  if (error) throw error;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Yes from the owner. Without a day: the next day with nothing planned. */
export async function approvePost(id: string, day?: string): Promise<Done<{ day: string }>> {
  return safely<{ day: string }>(async () => {
    const { shop, mine } = await myShop();
    const post = z.uuid().parse(id);
    let on = day && DAY.test(day) && !Number.isNaN(Date.parse(day)) ? day : "";
    if (on && on < todayInSriLanka()) on = todayInSriLanka();
    if (!on) {
      const { data } = await mine.from("lami_posts").select("day").gte("day", todayInSriLanka()).neq("id", post);
      const taken = new Set((data ?? []).map((x: { day: string }) => x.day));
      const d = new Date(`${todayInSriLanka()}T00:00:00Z`);
      while (taken.has(d.toISOString().slice(0, 10))) d.setUTCDate(d.getUTCDate() + 1);
      on = d.toISOString().slice(0, 10);
    }
    const { data, error } = await lamiDb()
      .from("lami_posts").update({ status: "approved", day: on, approved_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", post).eq("shop_id", shop.id).in("status", ["ready", "approved"]).not("picture_path", "is", null).select("id, size, headline, product_id, product_name, video_path");
    if (error) throw error;
    if (!data?.length) return { ok: false, problem: "no_post" };
    await intoPlaylist(shop.id, data[0]!, on);
    await event(shop.id, "approved", { post, name: data[0]!.product_name, day: on });
    revalidatePath("/lami", "layout");
    return { ok: true, day: on };
  });
}

export async function unapprovePost(id: string): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const { error } = await lamiDb().from("lami_posts").update({ status: "ready", day: null, approved_at: null, updated_at: new Date().toISOString() }).eq("id", z.uuid().parse(id)).eq("shop_id", shop.id).eq("status", "approved");
    if (error) throw error;
    await lamiDb().from("lami_slots").update({ status: "planned", updated_at: new Date().toISOString() }).eq("post_id", id).eq("shop_id", shop.id).eq("status", "approved");
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

/* ------------------------------------------------------------------ language --- */

/** Works before sign-in too (cookie); with a shop it is saved on the shop. */
export async function setLanguage(lang: string): Promise<Done> {
  return safely(async () => {
    const v = z.enum(["en", "si"]).parse(lang);
    (await cookies()).set(LANG_COOKIE, v, { path: "/", maxAge: 31536000, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
    const { userId, allowed, shop } = await getLami();
    if (userId && allowed && shop) await lamiDb().from("lami_shops").update({ ui_language: v }).eq("id", shop.id).eq("owner_id", userId);
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}
