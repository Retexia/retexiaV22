import "server-only";

import { lamiDb, type Post } from "./db";
import { graph, liveSending, type Line } from "./deliver";
import { linkFor } from "./files";
import { brainOf, event, type Slot } from "./manager";
import { SLOT } from "./plan";

const RETRY = [2, 5, 15, 30]; // minutes
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Out = { ok: true; id: string; link?: string } | { ok: false; problem: string; retry?: boolean; container?: string };

async function toFacebook(l: Line, s: Slot, p: Post, picture: string, video: string | null): Promise<Out> {
  if (s.format === "story") {
    const up = await graph(l, `/${l.external_id}/photos`, { url: picture, published: "false" });
    if (!up.ok) return up;
    const r = await graph(l, `/${l.external_id}/photo_stories`, { photo_id: String(up.data.id) });
    return r.ok ? { ok: true, id: String(r.data.post_id ?? up.data.id) } : r;
  }
  const r = video ? await graph(l, `/${l.external_id}/videos`, { file_url: video, description: p.caption }) : await graph(l, `/${l.external_id}/photos`, { url: picture, message: p.caption });
  if (!r.ok) return r;
  const id = String(r.data.post_id ?? r.data.id);
  return { ok: true, id, link: `https://www.facebook.com/${id}` };
}

async function toInstagram(l: Line, s: Slot, p: Post, picture: string, video: string | null, before: string | null): Promise<Out> {
  let box = before;
  if (box) { // a second try: never publish twice
    const st = await graph(l, `/${box}?fields=status_code`, null);
    if (st.ok && st.data.status_code === "PUBLISHED") return { ok: true, id: box };
    if (!st.ok || st.data.status_code !== "FINISHED") box = null;
  }
  if (!box) {
    const c = await graph(l, `/${l.external_id}/media`, { ...(video ? { media_type: s.format === "story" ? "STORIES" : "REELS", video_url: video } : { image_url: picture, ...(s.format === "story" ? { media_type: "STORIES" } : {}) }), ...(s.format === "story" ? {} : { caption: p.caption }) });
    if (!c.ok) return c;
    box = String(c.data.id);
  }
  for (let i = 0; i < 12; i++) {
    const st = await graph(l, `/${box}?fields=status_code`, null);
    if (st.ok && st.data.status_code === "FINISHED") break;
    if (st.ok && st.data.status_code === "ERROR") return { ok: false, problem: "Instagram couldn't use this file." };
    await wait(video ? 4000 : 1500);
  }
  const r = await graph(l, `/${l.external_id}/media_publish`, { creation_id: box });
  if (!r.ok) return { ...r, container: box };
  const link = await graph(l, `/${r.data.id}?fields=permalink`, null);
  return { ok: true, id: String(r.data.id), link: link.ok ? String(link.data.permalink ?? "") : undefined };
}

/** Sends one approved post to every connected Page and Instagram account. One failing account never stops the other. */
export async function publishSlot(s: Slot, shopId: string): Promise<"posted" | "retry" | "failed" | "waiting"> {
  const db = lamiDb();
  const [{ data: post }, { data: lines }, { data: sends }] = await Promise.all([
    db.from("lami_posts").select("*").eq("id", s.post_id!).eq("shop_id", shopId).maybeSingle(),
    db.from("lami_channels").select("id, kind, external_id, details").eq("shop_id", shopId).eq("status", "connected").in("kind", ["facebook", "instagram"]),
    db.from("lami_sends").select("*").eq("slot_id", s.id),
  ]);
  const p = post as Post | null;
  if (!p?.picture_path || !lines?.length) return "waiting";
  const [picture, video] = await Promise.all([linkFor(p.picture_path), p.video_path ? linkFor(p.video_path) : null]);
  if (!picture) return "retry";
  let bad = "", again = false, good = 0;
  for (const l of lines as Line[]) {
    let row = sends?.find((x) => x.channel_id === l.id) as { id: string; status: string; tries: number; container: string | null; next_at: string | null; problem: string | null } | undefined;
    if (row?.status === "sent") { good++; continue; }
    if (row?.status === "failed") { bad = row.problem ?? "failed"; continue; }
    if (row?.next_at && row.next_at > new Date().toISOString()) { again = true; continue; }
    if (!row) {
      const { data } = await db.from("lami_sends").insert({ shop_id: shopId, slot_id: s.id, channel_id: l.id }).select("*").maybeSingle();
      if (!data) continue; // someone else is sending it right now
      row = data as NonNullable<typeof row>;
    } else {
      // Take a retry with one update, so two ticks never send it together.
      const { data } = await db.from("lami_sends").update({ status: "sending", at: new Date().toISOString() }).eq("id", row.id).eq("status", "retry").select("id").maybeSingle();
      if (!data) continue;
    }
    const r = l.kind === "facebook" ? await toFacebook(l, s, p, picture, video) : await toInstagram(l, s, p, picture, video, row.container);
    const tries = row.tries + 1;
    if (r.ok) {
      good++;
      await db.from("lami_sends").update({ status: "sent", tries, external_id: r.id, link: r.link ?? null, problem: null, next_at: null }).eq("id", row.id);
      const first = (await brainOf(shopId)).comment_rules.first_comment.trim();
      if (first && s.format !== "story") await graph(l, `/${r.id}/comments`, { message: first });
      continue;
    }
    const retry = r.retry === true && tries <= RETRY.length;
    if (retry) again = true; else bad = r.problem;
    await db.from("lami_sends").update({ status: retry ? "retry" : "failed", tries, problem: r.problem.slice(0, 300), container: r.container ?? row.container, next_at: retry ? new Date(Date.now() + RETRY[tries - 1]! * 60_000).toISOString() : null }).eq("id", row.id);
  }
  if (again) return "retry";
  await db.from("lami_slots").update({ status: good ? "posted" : "failed", problem: bad || null, updated_at: new Date().toISOString() }).eq("id", s.id);
  // The owner hears the same day when something didn't go out.
  await event(shopId, bad ? "publish_failed" : "published", { slot: s.id, title: s.title, problem: bad || undefined });
  return good ? "posted" : "failed";
}

/** Called every minute once Lami is live. Does nothing while "live_sending" is off. */
export async function publishDue(now = new Date()) {
  if (!(await liveSending())) return { on: false, posted: 0 };
  const local = new Date(now.getTime() + 5.5 * 3600_000).toISOString(), today = local.slice(0, 10), time = local.slice(11, 16);
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const { data } = await lamiDb().from("lami_slots").select(`${SLOT}, shop_id`).eq("status", "approved").not("post_id", "is", null).gte("day", yesterday).lte("day", today).order("day").order("time").limit(20);
  let posted = 0;
  for (const s of (data as unknown as (Slot & { shop_id: string })[] | null) ?? []) if (s.day < today || s.time <= time) if ((await publishSlot(s, s.shop_id)) === "posted") posted++;
  return { on: true, posted };
}
