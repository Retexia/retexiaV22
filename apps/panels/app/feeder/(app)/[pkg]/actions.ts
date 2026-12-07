"use server";

import { AccessError, run, type ActionResult } from "@/lib/action";
import { getFeeder } from "@/lib/feeder/access";
import { checkLeads, type FacebookLeads } from "@/lib/feeder/bulk/facebook";
import { isWindow } from "@/lib/feeder/bulk/leads-csv";
import { toolFor } from "@/lib/feeder/tools";

/** Bulk create: the seller's Instant Forms and how many leads each has to take (nothing is saved). */
export async function checkFacebookLeads(input: { period: string }): Promise<ActionResult<FacebookLeads>> {
  return run(async () => {
    const feeder = await getFeeder();
    if (!feeder) throw new AccessError("Please sign in again.");
    if (!feeder.packages.some((p) => p.owned && toolFor(p.slug) === "bulk-import-v2")) throw new AccessError("Bulk create isn't part of your packages.");
    if (!isWindow(input.period)) return { ok: false, message: "Pick which leads to take." };
    try {
      return { ok: true, data: await checkLeads(feeder.user.id, input.period) };
    } catch (e) {
      const msg = e instanceof Error && /0059/.test(e.message) ? e.message : "Retexia couldn't read your Instant Forms just now. Please try again.";
      if (!(e instanceof Error && /0059/.test(e.message))) console.error("[feeder] check leads", e);
      return { ok: false, message: msg };
    }
  });
}
