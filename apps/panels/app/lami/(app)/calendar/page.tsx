import type { Metadata } from "next";
import { Playlist } from "@/components/lami/panel/playlist";
import { houseLook } from "@/lib/lami/business";
import { todayInSriLanka } from "@/lib/lami/day";
import { brainOf } from "@/lib/lami/manager";
import { special } from "@/lib/lami/occasions";
import { isRunning } from "@/lib/lami/options";
import { addDays, slots } from "@/lib/lami/plan";
import { posts, products, requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Playlist" };
export const maxDuration = 150;

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ from?: string; view?: string; plan?: string }> }) {
  const { shop, mine } = await requireShop("/calendar");
  const q = await searchParams, today = todayInSriLanka(), view = q.view === "month" ? "month" : "week";
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(q.from ?? "") && !Number.isNaN(Date.parse(q.from!)) ? q.from! : today;
  const first = view === "month" ? `${asked.slice(0, 7)}-01` : asked;
  const lead = view === "month" ? (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;
  const start = addDays(first, -lead), days = Array.from({ length: view === "month" ? 42 : 7 }, (_, i) => addDays(start, i));
  const [brain, items, list, all, { data: jobs }] = await Promise.all([
    brainOf(shop.id), products(mine), slots(shop.id, days[0]!, days.at(-1)!), posts(mine, 200),
    mine.from("lami_jobs").select("post_id, step, created_at").order("created_at", { ascending: false }).limit(60),
  ]);
  const step = new Map<string, string>();
  for (const j of (jobs as { post_id: string; step: string }[] | null) ?? []) if (!step.has(j.post_id)) step.set(j.post_id, j.step);
  return (
    <Playlist
      view={view} from={first} today={today} days={days} specials={special(days[0]!, days.at(-1)!)} perDay={brain.posts_a_day} style={houseLook(shop.style, [], shop.post_language)} openPlan={q.plan === "1"}
      slots={list.map((s) => { const p = all.find((x) => x.id === s.post_id); return { ...s, picture: p?.picture_path ? `/media/post/${p.id}?w=400&v=${p.picture_path.slice(-16, -4)}` : null, video: Boolean(p?.video_path), working: isRunning(step.get(s.post_id ?? "")) }; })}
      products={items.map((p) => ({ id: p.id, name: p.name, price: p.price }))}
    />
  );
}
