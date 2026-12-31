import "server-only";

import { createServerClient } from "@retexia/supabase/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Profile } from "./business";
import { lamiDb, type AnyDb, type Job, type Left, type Post, type Product, type Shop } from "./db";

/**
 * Who is here. `mine` is the person's own database session: the database itself shows only their own
 * shop's rows (RLS), so a forgotten filter can never show another shop. Writes go through lamiDb().
 */
export const getLami = cache(async () => {
  const mine = (await createServerClient()) as unknown as AnyDb;
  const { data } = await mine.auth.getUser();
  if (!data.user) return { userId: null, email: "", allowed: false, shop: null, mine };
  const [{ data: access }, { data: shop }] = await Promise.all([
    mine.from("lami_access").select("blocked").eq("user_id", data.user.id).maybeSingle(),
    mine.from("lami_shops").select("id, owner_id, name, about, phone, logo_path, ui_language, post_language, style, rules, ready").eq("owner_id", data.user.id).maybeSingle(),
  ]);
  // The first visit: the open door (0076) writes them on the list, unless the owner closed it.
  const allowed = access ? !(access as { blocked: boolean }).blocked : (await lamiDb().rpc("lami_enter", { p_user: data.user.id })).data === true;
  return { userId: data.user.id, email: data.user.email ?? "", allowed, shop: (shop as Shop | null) ?? null, mine };
});

/** For pages: signed in and not stopped. */
export async function requireAccess(path = "/") {
  const me = await getLami();
  if (!me.userId) redirect(`/auth/start?next=${encodeURIComponent(path)}`);
  if (!me.allowed) redirect("/closed");
  return { ...me, userId: me.userId };
}

/** For pages behind the setup: also has a finished shop. */
export async function requireShop(path = "/") {
  const me = await requireAccess(path);
  if (!me.shop?.ready) redirect("/welcome");
  return { ...me, shop: me.shop };
}

const POST = "id, product_id, product_name, status, size, style, picture_path, headline, caption, sure, watch_words, video_path, video_sure, video_notes, day, approved_at, created_at";
const JOB = "id, post_id, kind, step, problem, created_at, request";

export async function products(mine: AnyDb): Promise<Product[]> {
  const { data } = await mine.from("lami_products").select("id, name, price, facts, photo_path, created_at").eq("hidden", false).order("created_at", { ascending: false }).limit(200);
  return (data as Product[] | null) ?? [];
}

export async function posts(mine: AnyDb, limit = 60): Promise<Post[]> {
  const { data } = await mine.from("lami_posts").select(POST).order("created_at", { ascending: false }).limit(limit);
  return (data as Post[] | null) ?? [];
}

export async function post(mine: AnyDb, id: string): Promise<Post | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await mine.from("lami_posts").select(POST).eq("id", id).maybeSingle();
  return (data as Post | null) ?? null;
}

export async function lastJob(mine: AnyDb, postId: string): Promise<Job | null> {
  const { data } = await mine.from("lami_jobs").select(JOB).eq("post_id", postId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return (data as Job | null) ?? null;
}

/** What the owner told Lami in the setup. */
export async function profileOf(mine: AnyDb): Promise<Profile | null> {
  const { data } = await mine.from("lami_profiles").select("shop_id, kind, goal, buyers, answers, colours, designs").maybeSingle();
  return (data as Profile | null) ?? null;
}

/** What is left this month. Counted in the database, the same numbers that stop a new order. */
export async function left(shopId: string): Promise<Left> {
  const { data } = await lamiDb().rpc("lami_left", { p_shop: shopId });
  return (data as Left | null) ?? { posts: { limit: 0, left: 0 }, redos: { limit: 0, left: 0 }, videos: { limit: 0, left: 0 } };
}

/** Orders that got lost become "failed", so nobody waits for ever. */
export const sweep = async (shopId: string) => void (await lamiDb().rpc("lami_sweep", { p_shop: shopId }));

/** Our own Lami posts, used as sample pictures on the style cards: { "Bright and funny": "<path>" }. */
export const samples = cache(async (): Promise<Record<string, string>> => {
  const { data } = await lamiDb().from("lami_settings").select("value").eq("key", "samples").maybeSingle();
  return (data?.value as Record<string, string> | undefined) ?? {};
});
