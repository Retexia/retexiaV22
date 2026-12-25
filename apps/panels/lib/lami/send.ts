import "server-only";

import { lamiDb } from "./db";

/**
 * Hands one order to n8n. The address is a secret kept in the database (lami_settings), and it only
 * carries the job's id: n8n takes the job itself (lami_claim), once. If n8n can't be reached the
 * order becomes "failed" at once, so the person sees it and nothing is counted.
 */
export async function sendToN8n(jobId: string, kind: "post" | "video") {
  const db = lamiDb();
  try {
    const { data } = await db.from("lami_settings").select("value").eq("key", "webhooks").maybeSingle();
    const url = (data?.value as Record<string, string> | undefined)?.[kind];
    if (!url) throw new Error("no webhook address in lami_settings");
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job: jobId }), signal: AbortSignal.timeout(12_000) });
    if (!res.ok) throw new Error(`n8n answered ${res.status}`);
    return true;
  } catch (error) {
    console.error("[lami] could not hand over the order:", error instanceof Error ? error.message : error);
    const { data: job } = await db.from("lami_jobs").select("step").eq("id", jobId).maybeSingle();
    if (job?.step !== "waiting") return true; // it did arrive, only the answer got lost
    await db.rpc("lami_finish", { p_job: jobId, p_result: { ok: false, problem: "not_started" } });
    return false;
  }
}
