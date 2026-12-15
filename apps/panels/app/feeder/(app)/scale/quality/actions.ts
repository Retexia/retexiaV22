"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AccessError, dbMessage, run, type ActionResult } from "@/lib/action";
import { feederDb } from "@/lib/feeder/db";
import { scaleUser } from "@/lib/feeder/scale/data";
import { approvePlan, buildPlan, countsOf, sendEvents } from "@/lib/feeder/scale/quality-data";

async function user() {
  const u = await scaleUser();
  if (!u) throw new AccessError("Please sign in again.");
  return u;
}
const done = () => revalidatePath("/scale/quality");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const numId = z.string().regex(/^\d{5,25}$/);

const previewInput = z.object({
  text: z.string().min(1).max(2_000_000),
  file_name: z.string().max(200),
  from: day,
  to: day,
  full: z.boolean(),
  statuses: z.record(z.string().max(100), z.enum(["Intake", "Converted", "Lost", "skip"])),
  confirmed: z.record(z.string().regex(/^\d+$/), z.union([numId, z.literal("")])),
});
export type PreviewInput = z.input<typeof previewInput>;

/** Reads the order file, matches it to the leads and saves a preview. Nothing goes to Meta. */
export async function previewOrders(input: PreviewInput): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const u = await user();
    const p = previewInput.parse(input);
    if (p.from > p.to) return { ok: false, message: "The first date must be before the last one." };
    // The file's lead dates, whole days in Sri Lanka time.
    const coverage = { from: new Date(`${p.from}T00:00:00+05:30`).toISOString(), to: new Date(`${p.to}T23:59:59.999+05:30`).toISOString(), full: p.full };
    const r = await buildPlan(u.id, p.text, coverage, { statuses: p.statuses, confirmed: p.confirmed });
    if ("problem" in r) return { ok: false, message: r.problem };
    const db = feederDb();
    // One open preview at a time: an older one is replaced.
    await db.from("lq_uploads").update({ state: "discarded" }).eq("user_id", u.id).eq("state", "preview");
    const { data, error } = await db
      .from("lq_uploads")
      .insert({ user_id: u.id, file_name: p.file_name.slice(0, 200), orders: r.orders, covers_from: coverage.from, covers_to: coverage.to, full_export: p.full, plan: r.plan, counts: countsOf(r.plan) })
      .select("id")
      .single();
    if (error) return { ok: false, message: /lq_uploads/.test(error.message) ? "Lead quality needs migration 0064 in Supabase." : dbMessage(error) };
    done();
    return { ok: true, message: "Preview ready. Nothing was sent to Meta.", data: { id: String(data.id) } };
  });
}

/** Approve: save the statuses and send the events. */
export async function approveOrders(id: string, notQualifiedOk: boolean): Promise<ActionResult> {
  return run(async () => {
    const u = await user();
    const r = await approvePlan(u.id, z.string().uuid().parse(id), z.boolean().parse(notQualifiedOk));
    done();
    return r.ok ? { ok: true, message: r.message } : { ok: false, message: r.message };
  });
}

export async function discardPreview(id: string): Promise<ActionResult> {
  return run(async () => {
    const u = await user();
    await feederDb().from("lq_uploads").update({ state: "discarded" }).eq("user_id", u.id).eq("id", z.string().uuid().parse(id)).eq("state", "preview");
    done();
    return { ok: true, message: "Preview discarded. Nothing was sent." };
  });
}

/** Try again: the failed (and still waiting) events. */
export async function retryEvents(): Promise<ActionResult> {
  return run(async () => {
    const u = await user();
    const r = await sendEvents(u.id, { retry: true });
    done();
    if (!r.sent && !r.failed && !r.old) return { ok: true, message: "Nothing is waiting to be sent." };
    return r.failed ? { ok: false, message: `${r.sent} sent, ${r.failed} failed again. The reason is next to each one.` } : { ok: true, message: `${r.sent} events sent to Meta.${r.old ? ` ${r.old} were too old for Meta.` : ""}` };
  });
}

/** The dataset for one Page ("" removes it). */
export async function saveDataset(pageId: string, datasetId: string): Promise<ActionResult> {
  return run(async () => {
    const u = await user();
    const page = numId.parse(pageId);
    const db = feederDb();
    const ds = datasetId.trim();
    if (!ds) {
      await db.from("lq_settings").delete().eq("user_id", u.id).eq("page_id", page);
      done();
      return { ok: true, message: "Dataset removed." };
    }
    if (!/^\d{5,25}$/.test(ds)) return { ok: false, message: "A dataset ID is a long number (Events Manager → Datasets)." };
    const { error } = await db.from("lq_settings").upsert({ user_id: u.id, page_id: page, dataset_id: ds, updated_at: new Date().toISOString() }, { onConflict: "user_id,page_id" });
    if (error) return { ok: false, message: /lq_settings/.test(error.message) ? "Lead quality needs migration 0064 in Supabase." : dbMessage(error) };
    done();
    return { ok: true, message: "Dataset saved." };
  });
}
