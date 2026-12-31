import "server-only";

import { planPrompt } from "./brain/prompts";
import { lookFor } from "./business";
import { readPlan } from "./brain/read";
import type { Brain, Format } from "./brain/types";
import { lamiDb, type Shop } from "./db";
import { todayInSriLanka } from "./day";
import { event, factsOf, type Slot } from "./manager";
import { special } from "./occasions";
import { think } from "./think";

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const SLOT = "id, day, time, format, topic, title, idea, why, product_id, campaign_id, style, language, post_id, status, problem, made_by";

export async function slots(shopId: string, from: string, to: string): Promise<Slot[]> {
  const { data } = await lamiDb().from("lami_slots").select(SLOT).eq("shop_id", shopId).neq("status", "skipped").gte("day", from).lte("day", to).order("day").order("time").limit(400);
  return (data as Slot[] | null) ?? [];
}

const timeFor = (b: Brain, format: Format, taken: string[]) => {
  const list = format === "story" ? b.story_times : b.post_times;
  return list.find((t) => !taken.includes(t)) ?? list.at(-1) ?? "18:30";
};

/** Lami fills the empty places of the next 7 days with ideas. Only ideas: no picture is made and nothing is spent on drawing. */
export async function planWeek(shop: Shop, wish = "", from = addDays(todayInSriLanka(), 1)): Promise<{ ok: true; made: number } | { ok: false; problem: string }> {
  const db = lamiDb(), days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const [f, there, { data: before }] = await Promise.all([
    factsOf(shop), slots(shop.id, days[0]!, days[6]!),
    db.from("lami_slots").select("title").eq("shop_id", shop.id).order("created_at", { ascending: false }).limit(20),
  ]);
  if (!f.products.length) return { ok: false, problem: "no_product" };
  const b = f.brain, perDay = Math.max(1, b.posts_a_day), need = (d: string, story: boolean) => Math.max(0, (story ? b.stories_a_day : perDay) - there.filter((s) => s.day === d && (s.format === "story") === story).length);
  const open = days.filter((d) => need(d, false) + need(d, true) > 0);
  if (!open.length) return { ok: false, problem: "week_full" };
  const t = await think(shop.id, "plan", planPrompt({ ...f, days: open, perDay, stories: b.stories_a_day, occasions: special(from, addDays(days[6]!, 3)).map((s) => ({ day: s.day, name: s.en })), recent: ((before as { title: string }[] | null) ?? []).map((x) => x.title), language: shop.post_language, wish }));
  if (!t.ok) return { ok: false, problem: t.problem };
  // The one or two designs the owner picked take turns.
  const { data: mine } = await db.from("lami_profiles").select("designs").eq("shop_id", shop.id).maybeSingle();
  const picked = ((mine?.designs as string[] | undefined) ?? []).filter(Boolean), looks = (picked.length ? picked : [shop.style]).map((x) => lookFor(x, shop.post_language));
  const taken = there.map((s) => ({ day: s.day, story: s.format === "story", time: s.time }));
  const rows = [];
  for (const s of readPlan(t.text, open, perDay, b.stories_a_day, f.products.map((p) => p.id))) {
    const story = s.format === "story";
    if (taken.filter((x) => x.day === s.day && x.story === story).length >= (story ? b.stories_a_day : perDay)) continue;
    const time = timeFor(b, s.format, taken.filter((x) => x.day === s.day && x.story === story).map((x) => x.time));
    taken.push({ day: s.day, story, time });
    rows.push({ ...s, shop_id: shop.id, time, style: looks[rows.length % looks.length]!, made_by: "lami", product_id: s.product_id ?? f.products[rows.length % f.products.length]!.id });
  }
  if (!rows.length) return { ok: false, problem: "no_thinking" };
  const { error } = await db.from("lami_slots").insert(rows);
  if (error) throw error;
  await event(shop.id, "planned", { n: rows.length });
  return { ok: true, made: rows.length };
}

/** For shops that let Lami plan alone: keeps the next 7 days filled, at most once a day per shop. */
export async function planAhead(): Promise<number> {
  const db = lamiDb(), today = todayInSriLanka();
  const { data } = await db.from("lami_brains").select("shop_id").eq("autopilot", "auto").limit(200);
  let made = 0;
  for (const { shop_id } of (data as { shop_id: string }[] | null) ?? []) {
    const { data: lately } = await db.from("lami_thoughts").select("id").eq("shop_id", shop_id).eq("what", "plan").gte("at", new Date(Date.now() - 20 * 3600_000).toISOString()).limit(1);
    if (lately?.length || (await slots(shop_id, addDays(today, 1), addDays(today, 3))).length) continue;
    const { data: shop } = await db.from("lami_shops").select("*").eq("id", shop_id).eq("ready", true).maybeSingle();
    if (!shop) continue;
    const r = await planWeek(shop as Shop);
    if (r.ok) made += r.made;
  }
  return made;
}
