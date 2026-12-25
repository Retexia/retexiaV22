import { NextResponse } from "next/server";
import { getLami, lastJob, sweep } from "@/lib/lami/session";

/** The real step of the newest order of one post, for the waiting page. Only the shop's own posts (RLS). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const none = { headers: { "cache-control": "no-store" } };
  const { allowed, shop, mine } = await getLami();
  if (!allowed || !shop || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ step: null }, { status: 404, ...none });
  await sweep(shop.id);
  const job = await lastJob(mine, id);
  if (!job) return NextResponse.json({ step: null }, { status: 404, ...none });
  return NextResponse.json({ job: job.id, kind: job.kind, step: job.step }, none);
}
