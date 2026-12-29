import type { Metadata } from "next";
import { CustomersView, type Who } from "@/components/lami/panel/customers";
import { requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  const { mine } = await requireShop("/customers");
  const [q, { data }] = await Promise.all([searchParams, mine.from("lami_people").select("*, lami_chats(id, heat, status), lami_orders(id, status)").order("last_at", { ascending: false }).limit(500)]);
  const all = ((data as unknown as (Omit<Who, "chat"> & { lami_chats: Who["chat"] | Who["chat"][] })[] | null) ?? []).map((p) => ({ ...p, chat: Array.isArray(p.lami_chats) ? (p.lami_chats[0] ?? null) : p.lami_chats })) as Who[];
  const real = all.filter((p) => !p.practice), show = q.show ?? (real.length || !all.length ? "all" : "practice"), find = (q.q ?? "").trim().toLowerCase();
  const list = (show === "practice" ? all.filter((p) => p.practice) : real.filter((p) => (show === "buyers" ? p.lami_orders.some((o) => o.status !== "cancelled") : show === "hot" ? (p.chat?.heat ?? 0) >= 70 : true)))
    .filter((p) => !find || [p.name, p.phone, p.address, p.note, ...p.tags].join(" ").toLowerCase().includes(find));
  return <CustomersView list={list} show={show} find={q.q ?? ""} practice={all.length - real.length} />;
}
