import { csv, localPhone } from "@/lib/lami/csv";
import type { Person } from "@/lib/lami/manager";
import { getLami } from "@/lib/lami/session";

export async function GET() {
  const { allowed, shop, mine } = await getLami();
  if (!allowed || !shop) return new Response("Not found", { status: 404 });
  const { data } = await mine.from("lami_people").select("*").eq("practice", false).order("last_at", { ascending: false }).limit(5000);
  return csv(["Name", "Phone", "Address", "From", "Tags", "Note", "First seen", "Last seen"], ((data as Person[] | null) ?? []).map((p) => [p.name, localPhone(p.phone), p.address, p.channel, p.tags.join(" "), p.note, p.created_at.slice(0, 10), p.last_at.slice(0, 10)]));
}
