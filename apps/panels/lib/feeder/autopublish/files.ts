import "server-only";

import { downloadUrl, head, r2Ready, remove } from "@/lib/storage/r2";
import { feederDb } from "../db";

/**
 * Where an Autopublish creative lives.
 *   {user}/r2/{uuid}-{name}   a video in Cloudflare R2 (big files, free downloads)
 *   {user}/{uuid}-{name}      Supabase Storage bucket "autopublish" (images, and older videos)
 * Both start with the seller's id, so the ownership checks stay the same.
 */
export const BUCKET = "autopublish";
export const isR2Path = (p: string) => p.split("/")[1] === "r2";
export { r2Ready };

/** Short-lived download links for these files (missing Supabase files are left out). */
export async function fileLinks(paths: string[], seconds = 3600): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const sb = [...new Set(paths.filter((p) => !isR2Path(p)))];
  for (const p of paths) if (isR2Path(p) && r2Ready()) out.set(p, downloadUrl(p, seconds));
  if (sb.length) {
    const { data } = await feederDb().storage.from(BUCKET).createSignedUrls(sb, seconds);
    for (const s of data ?? []) if (s.path && s.signedUrl && !s.error) out.set(s.path, s.signedUrl);
  }
  return out;
}

/** The files that are really there (finished uploading, not yet cleaned up). */
export async function filesPresent(paths: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  const r2 = paths.filter(isR2Path);
  if (r2.length && r2Ready()) {
    const found = await Promise.all(r2.map(async (p) => ((await head(p)) ? p : null)));
    for (const p of found) if (p) out.add(p);
  }
  const sb = paths.filter((p) => !isR2Path(p));
  if (sb.length) for (const p of (await fileLinks(sb, 60)).keys()) out.add(p);
  return out;
}

/**
 * Deletes R2 videos nobody needs any more: every media node that uses the file,
 * in every launch it was used in (one launch per ad account), is done, i.e. Meta
 * and TikTok have it and finished processing it. A failed or waiting node keeps
 * the file (a retry may fetch it again); the bucket's 7-day rule removes leftovers.
 */
export async function releaseFinishedFiles(paths: string[]): Promise<number> {
  const r2 = [...new Set(paths.filter(isR2Path))];
  if (!r2.length || !r2Ready()) return 0;
  const db = feederDb();
  const { data: uses } = await db.from("ad_creatives").select("launch_ref, position, storage_path").in("storage_path", r2);
  const refs = [...new Set((uses ?? []).map((u) => u.launch_ref as string))];
  if (!refs.length) return 0;
  const { data: nodes } = await db.from("ad_nodes").select("launch_ref, state, creative_positions").in("launch_ref", refs).eq("level", "media");
  let removed = 0;
  for (const p of r2) {
    const mine = (uses ?? []).filter((u) => u.storage_path === p);
    const media = (nodes ?? []).filter((n) => mine.some((u) => u.launch_ref === n.launch_ref && ((n.creative_positions as number[] | null) ?? []).includes(u.position as number)));
    // Every launch that uses the file must have at least one media node, and all of them done.
    const covered = mine.every((u) => media.some((n) => n.launch_ref === u.launch_ref));
    if (covered && media.length && media.every((n) => n.state === "done") && (await remove(p))) removed++;
  }
  return removed;
}

/**
 * Supabase Storage uploads (images, and older videos) follow the R2 rule: more than 7 days old and
 * no unfinished launch needs them (feeder.autopublish_stale_files) → deleted. Runs with every tick
 * and once a day (0070).
 */
export async function releaseStaleBucketFiles(limit = 100): Promise<number> {
  const db = feederDb();
  const { data, error } = await db.rpc("autopublish_stale_files", { p_limit: limit });
  // PGRST202: the list function isn't in the database yet (migration 0070): nothing to do.
  if (error?.code === "PGRST202") return 0;
  if (error) throw new Error(`stale files: ${error.message}`);
  const paths = ((data ?? []) as { path: string }[]).map((r) => r.path).filter(Boolean);
  if (!paths.length) return 0;
  const { data: removed, error: rmError } = await db.storage.from(BUCKET).remove(paths);
  if (rmError) throw new Error(`remove: ${rmError.message}`);
  return removed?.length ?? 0;
}
