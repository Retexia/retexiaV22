import "server-only";

import { feederDb } from "../db";
import type { productsForWorker } from "../data";
import { resolveName, type MatchIndex } from "./match";

export { indexes, withNames } from "./match";

/**
 * Bulk create: the product of each lead form, known before the courier file is built.
 *
 *   1. the seller picked it before for this Instant Form (feeder.ad_lead_forms, also where
 *      Autopublish remembers the forms it made or used);
 *   2. the form's leads came from ads Autopublish launched for one product (ad_nodes → ad_launches);
 *   3. the name: theirs or a product's, exactly or the same name with another date (match.ts).
 */

export type WorkerProduct = Awaited<ReturnType<typeof productsForWorker>>[number];
export type Known = { form: Map<string, number>; ad: Map<string, number> };

/** Forms the seller (or Autopublish) linked to a product, and the ads Autopublish launched per product. */
export async function knownForms(userId: string): Promise<Known> {
  const db = feederDb();
  const [{ data: forms }, { data: launches }] = await Promise.all([
    db.from("ad_lead_forms").select("form_id, product_id").eq("user_id", userId).eq("platform", "meta").not("product_id", "is", null),
    db.from("ad_launches").select("ref, product_id").eq("user_id", userId).not("product_id", "is", null).order("created_at", { ascending: false }).limit(300),
  ]);
  const byRef = new Map((launches ?? []).map((l) => [String(l.ref), Number(l.product_id)]));
  const ad = new Map<string, number>();
  if (byRef.size) {
    const { data: ads } = await db.from("ad_nodes").select("platform_id, launch_ref").eq("user_id", userId).eq("platform", "meta").eq("level", "ad").not("platform_id", "is", null).in("launch_ref", [...byRef.keys()]);
    for (const a of ads ?? []) {
      const p = byRef.get(String(a.launch_ref));
      if (p) ad.set(String(a.platform_id), p);
    }
  }
  return { form: new Map((forms ?? []).map((f) => [String(f.form_id), Number(f.product_id)])), ad };
}

/** The product id of one Instant Form (null = let the worker match its name, or ask). */
export function productOfForm(form: { id: string; name: string }, adIds: (string | null | undefined)[], known: Known, idxs: MatchIndex[]): number | null {
  const picked = known.form.get(form.id);
  if (picked) return picked;
  const fromAds = new Set(adIds.map((a) => (a ? known.ad.get(String(a)) : undefined)).filter((p): p is number => typeof p === "number"));
  if (fromAds.size === 1) return [...fromAds][0]!;
  return resolveName(form.name, idxs);
}
