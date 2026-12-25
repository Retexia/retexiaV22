import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// The lami_ tables (0073) are not in the generated types yet; the rows are typed by hand below.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyDb = SupabaseClient<any, "public", any>;

let client: AnyDb | null = null;

/** Service-role client for Lami's writes and files. Server code only: always limit the query to the signed-in shop. */
export function lamiDb(): AnyDb {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (apps/panels, server-side).");
  return (client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }) as AnyDb);
}

export const BUCKET = "lami-files";

export type Shop = {
  id: string;
  owner_id: string;
  name: string;
  about: string;
  phone: string;
  logo_path: string | null;
  ui_language: "en" | "si";
  post_language: "Sinhala" | "English";
  style: string;
  rules: string;
  ready: boolean;
};
export type Product = { id: string; name: string; price: string; facts: string; photo_path: string; created_at: string };
export type Post = {
  id: string;
  product_id: string | null;
  product_name: string;
  status: "making" | "ready" | "failed" | "approved";
  size: string;
  style: string;
  picture_path: string | null;
  headline: string;
  caption: string;
  sure: boolean;
  watch_words: string[];
  video_path: string | null;
  video_sure: boolean;
  video_notes: string[];
  day: string | null;
  approved_at: string | null;
  created_at: string;
};
export type Job = {
  id: string;
  post_id: string;
  kind: "post" | "redo" | "video";
  step: "waiting" | "thinking" | "drawing" | "checking" | "done" | "failed";
  problem: string | null;
  created_at: string;
  request: Record<string, unknown>;
};
export type Left = Record<"posts" | "redos" | "videos", { limit: number; left: number }>;
