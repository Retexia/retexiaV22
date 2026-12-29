import type { Metadata } from "next";
import { OrdersView } from "@/components/lami/panel/orders";
import type { Order } from "@/lib/lami/manager";
import { products, requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ show?: string; q?: string }> }) {
  const { mine } = await requireShop("/orders");
  const [q, items, { data }] = await Promise.all([searchParams, products(mine), mine.from("lami_orders").select("*").order("number", { ascending: false }).limit(500)]);
  const all = (data as Order[] | null) ?? [], real = all.filter((o) => !o.practice);
  const show = q.show ?? (real.length || !all.length ? "open" : "practice"), find = (q.q ?? "").trim().toLowerCase();
  const list = (show === "practice" ? all.filter((o) => o.practice) : real.filter((o) => (show === "open" ? !["delivered", "cancelled"].includes(o.status) : show === "all" ? true : o.status === show)))
    .filter((o) => !find || [o.number, o.name, o.phone, o.address, o.product_name].join(" ").toLowerCase().includes(find));
  const count = (s: string) => real.filter((o) => o.status === s).length;
  return <OrdersView list={list} show={show} find={q.q ?? ""} products={items.map((p) => ({ id: p.id, name: p.name, price: p.price }))} counts={{ new: count("new"), confirmed: count("confirmed"), packed: count("packed"), sent: count("sent"), delivered: count("delivered"), practice: all.length - real.length }} />;
}
