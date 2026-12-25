"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { lamiDb } from "@/lib/lami/db";
import { todayInSriLanka } from "@/lib/lami/day";
import { cleanPhoto, saveFile } from "@/lib/lami/files";
import { LANG_COOKIE } from "@/lib/lami/lang";
import { ENERGIES, LANGUAGES, MOODS, MOTIONS, MUSIC, SIZES, STYLES } from "@/lib/lami/options";
import { sendToN8n } from "@/lib/lami/send";
import { getLami } from "@/lib/lami/session";

/** Every answer is a short word the page turns into a friendly sentence (lib/lami/text.ts → problem). */
type Done<T = object> = ({ ok: true } & T) | { ok: false; problem: string };

const values = <T extends { value: string }>(list: readonly T[]) => list.map((x) => x.value) as [string, ...string[]];
const line = (max: number) => z.string().trim().transform((s) => s.replace(/\s+/g, " ").slice(0, max));
const long = (max: number) => z.string().trim().transform((s) => s.slice(0, max));

class Stop extends Error {}

/** Signed in and on Lami's list, or stop. Every action starts here. */
async function me() {
  const who = await getLami();
  if (!who.userId || !who.allowed) throw new Stop("no_shop");
  return { ...who, userId: who.userId };
}
async function myShop() {
  const who = await me();
  if (!who.shop) throw new Stop("no_shop");
  return { ...who, shop: who.shop };
}

async function safely<T extends object>(work: () => Promise<Done<T>>): Promise<Done<T>> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof Stop) return { ok: false, problem: error.message };
    if (error instanceof z.ZodError) return { ok: false, problem: error.issues[0]?.message?.match(/^[a-zA-Z_]+$/)?.[0] ?? "bad_order" };
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error("[lami action]", error);
    return { ok: false, problem: "" };
  }
}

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
  const { data, error } = await lamiDb().rpc("lami_start", { p_user: userId, p_order: order });
  if (error) throw error;
  const r = data as { ok: boolean; new?: boolean; job_id?: string; post_id?: string; reason?: string };
  if (!r.ok || !r.job_id || !r.post_id) return { ok: false, problem: r.reason ?? "bad_order" };
  // The same click again (double tap, slow internet): the order is already with n8n.
  if (r.new) await sendToN8n(r.job_id, order.kind === "video" ? "video" : "post");
  revalidatePath("/lami", "layout");
  return { ok: true, post: r.post_id };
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
    const v = z.object({ click: z.uuid(), post: z.uuid(), how: z.enum(["redo", "simple", "detailed"]) }).parse(input);
    // Same wish, feeling and language as the first time.
    const { data } = await mine.from("lami_jobs").select("request").eq("post_id", v.post).in("kind", ["post", "redo"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const before = { ...((data?.request as Record<string, unknown> | undefined) ?? {}) };
    delete before.change;
    delete before.product_id;
    return start(userId, { ...before, ...CHANGES[v.how], kind: "redo", click: v.click, post_id: v.post });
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
      .eq("id", post).eq("shop_id", shop.id).in("status", ["ready", "approved"]).not("picture_path", "is", null).select("id");
    if (error) throw error;
    if (!data?.length) return { ok: false, problem: "no_post" };
    revalidatePath("/lami", "layout");
    return { ok: true, day: on };
  });
}

export async function unapprovePost(id: string): Promise<Done> {
  return safely(async () => {
    const { shop } = await myShop();
    const { error } = await lamiDb().from("lami_posts").update({ status: "ready", day: null, approved_at: null, updated_at: new Date().toISOString() }).eq("id", z.uuid().parse(id)).eq("shop_id", shop.id).eq("status", "approved");
    if (error) throw error;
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
