import "server-only";

import { headers } from "next/headers";
import { cache } from "react";
import { panelForHost } from "../panel";
import { BRANDS, type Brand, type Space } from "./brand";
import { before0061 } from "./data";
import { feederDb } from "./db";

/** The product (public.products slug) behind each space. */
export const spaceSlug = (space: Space) =>
  space === "metaflow" ? process.env.METAFLOW_PRODUCT_SLUG || "metaflow" : process.env.FEEDER_PRODUCT_SLUG || "feeder";

/** metaflow.retexia.com → "metaflow"; feeder.retexia.com (and anything else) → "feeder". */
export const currentSpace = cache(async (): Promise<Space> => {
  const h = await headers();
  return panelForHost(h.get("x-forwarded-host") ?? h.get("host")) === "metaflow" ? "metaflow" : "feeder";
});

export const currentBrand = async (): Promise<Brand> => BRANDS[await currentSpace()];

/** The panels an account uses (empty = not set up yet). */
export async function spacesOf(userId: string): Promise<Space[]> {
  const { data } = await feederDb().from("customers").select("*").eq("user_id", userId).maybeSingle();
  if (!data) return [];
  return ((data.spaces as Space[] | undefined) ?? ["feeder"]).filter((s) => s in BRANDS);
}

/** Where to link a customer (messages sent without a request): MetaFlow when that's the only panel they use. */
export async function panelUrlFor(userId: string) {
  const spaces = await spacesOf(userId).catch(() => [] as Space[]);
  if (spaces.length === 1 && spaces[0] === "metaflow") return (process.env.METAFLOW_PANEL_URL || `https://${BRANDS.metaflow.host}`).replace(/\/+$/, "");
  return (process.env.FEEDER_PANEL_URL || `https://${BRANDS.feeder.host}`).replace(/\/+$/, "");
}

/**
 * The account uses this panel: its Feeder row is made (or the space added) on first use, so
 * Lingo, Auto comment and the courier file see the right products from the start.
 */
export const joinSpace = cache(async (userId: string, space: Space, name?: string | null) => {
  const db = feederDb();
  const { data, error } = await db.rpc("join_space", { p_user: userId, p_space: space, p_name: name ?? null });
  if (before0061(error) && space === "feeder") {
    // Before 0061: the plain Feeder row, as before.
    const { error: e2 } = await db.from("customers").upsert({ user_id: userId, name: name?.trim() || null }, { onConflict: "user_id", ignoreDuplicates: true });
    if (e2) throw new Error(`Feeder customer: ${e2.message}`);
    return ["feeder"] as Space[];
  }
  if (before0061(error)) throw new Error("MetaFlow is being set up (run migration 0061_metaflow.sql).");
  if (error) throw new Error(`Feeder customer: ${error.message}`);
  return (data ?? []) as Space[];
});
