"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { lamiDb } from "@/lib/lami/db";
import { todayInSriLanka } from "@/lib/lami/day";
import { cleanPhoto, saveFile } from "@/lib/lami/files";
import { LANG_COOKIE } from "@/lib/lami/lang";
import { line, long, me, myShop, safely, values, type Done } from "@/lib/lami/act";
import { brainOf, event } from "@/lib/lami/manager";
import { ENERGIES, LANGUAGES, MOODS, MOTIONS, MUSIC, SIZES, STYLES, TALL } from "@/lib/lami/options";
import { startJob } from "@/lib/lami/orders";
import { getLami } from "@/lib/lami/session";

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
      : await db.from("lami_shops").insert({ ...v, owner_id: userId });
    if (error) throw error;
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

const settingsSchema = shopSchema.extend({ style: z.enum(values(STYLES)), rules: long(500), ui_language: z.enum(["en", "si"]) }).partial();

export async function saveSettings(input: unknown): Promise<Done> {
  return safely(async () => {
    const { userId, shop } = await myShop();
    const v = settingsSchema.parse(input);
    const { error } = await lamiDb().from("lami_shops").update({ ...v, updated_at: new Date().toISOString() }).eq("id", shop.id).eq("owner_id", userId);
    if (error) throw error;
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

export async function finishSetup(style: string): Promise<Done> {
  return safely(async () => {
    const { userId, shop, mine } = await myShop();
    const chosen = z.enum(values(STYLES)).parse(style);
    if (!shop.name || !shop.phone) return { ok: false, problem: "shopName" };
    const { count } = await mine.from("lami_products").select("id", { count: "exact", head: true });
    if (!count) return { ok: false, problem: "no_product" };
    const { error } = await lamiDb().from("lami_shops").update({ style: chosen, ready: true, updated_at: new Date().toISOString() }).eq("id", shop.id).eq("owner_id", userId);
    if (error) throw error;
    revalidatePath("/lami", "layout");
    return { ok: true };
  });
}

export async function saveLogo(form: FormData): Promise<Done> {
  return safely(async () => {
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
    return { ok: true };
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
  style: z.enum(values(STYLES)),
  mood: z.enum(values(MOODS)),
  language: z.enum(LANGUAGES),
  headline: line(80),
  buyers: line(80),
});

export async function makePost(input: unknown): Promise<Done<{ post: string }>> {
  return safely(async () => {
    const { userId } = await myShop();
    return start(userId, { kind: "post", ...postSchema.parse(input) });
  });
}

const CHANGES = {
  redo: {},
  simple: { style: "Clean and minimal", change: "Fewer things in the picture. One big product, few words and a lot of empty space." },
  detailed: { style: "Full and detailed", change: "More to look at: more details around the product, but every word easy to read." },
} as const;

export async function redoPost(input: unknown): Promise<Done<{ post: string }>> {
  return safely(async () => {
    const { userId, mine } = await myShop();
    const v = z.object({ click: z.uuid(), post: z.uuid(), how: z.enum(["redo", "simple", "detailed"]), tell: long(200).default("") }).parse(input);
    // Same wish, feeling and language as the first time.
    const { data } = await mine.from("lami_jobs").select("request").eq("post_id", v.post).in("kind", ["post", "redo"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const before = { ...((data?.request as Record<string, unknown> | undefined) ?? {}) };
    delete before.change;
    delete before.product_id;
    const how: { style?: string; change?: string } = CHANGES[v.how];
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
