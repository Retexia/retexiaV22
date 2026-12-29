import { csv, localPhone } from "@/lib/lami/csv";
import type { Order } from "@/lib/lami/manager";
import { getLami } from "@/lib/lami/session";

export async function GET() {
  const { allowed, shop, mine } = await getLami();
  if (!allowed || !shop) return new Response("Not found", { status: 404 });
  const { data } = await mine.from("lami_orders").select("*").eq("practice", false).order("number", { ascending: false }).limit(5000);
  return csv(["Order", "Date", "Status", "Product", "Price", "Qty", "Name", "Phone", "Address", "Note", "Taken by"], ((data as Order[] | null) ?? []).map((o) => [o.number, o.created_at.slice(0, 10), o.status, o.product_name, o.price, o.qty, o.name, localPhone(o.phone), o.address, o.note, o.taken_by]));
}
