import "server-only";

import { fileLinks, filesPresent } from "./autopublish/files";
import { feederDb } from "./db";

/** A seller's draft for a tool (null when there is none). */
export async function getDraft<T = Record<string, unknown>>(userId: string, tool: "autopublish" | "bulk_create"): Promise<{ data: T; updated_at: string } | null> {
  const { data } = await feederDb().from("drafts").select("data, updated_at").eq("user_id", userId).eq("tool", tool).maybeSingle();
  return data ? { data: data.data as T, updated_at: data.updated_at as string } : null;
}

export type DraftCreative = { path: string; name: string; kind: "video" | "image"; mime: string; size: number; width: number | null; height: number | null; duration: number | null };

/** Uploaded videos / images of an Autopublish draft, with short-lived links to show them again (only the seller's own, still in storage). */
export async function draftCreatives(userId: string, list: unknown): Promise<(DraftCreative & { preview: string })[]> {
  const items = (Array.isArray(list) ? list : []).filter((c): c is DraftCreative => typeof c?.path === "string" && c.path.startsWith(`${userId}/`)).slice(0, 10);
  if (!items.length) return [];
  const paths = items.map((c) => c.path);
  const [there, urls] = await Promise.all([filesPresent(paths), fileLinks(paths, 6 * 3600)]);
  return items.filter((c) => there.has(c.path) && urls.has(c.path)).map((c) => ({ ...c, preview: urls.get(c.path)! }));
}
