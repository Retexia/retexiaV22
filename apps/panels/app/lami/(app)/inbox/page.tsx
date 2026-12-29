import type { Metadata } from "next";
import { InboxView, type Row } from "@/components/lami/panel/inbox";
import { brainOf, type Message, type Order, type Person } from "@/lib/lami/manager";
import { products, requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Inbox" };
export const maxDuration = 120;
const SHOW = ["all", "needs_you", "hot", "done", "practice"] as const;

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ chat?: string; show?: string }> }) {
  const { shop, mine } = await requireShop("/inbox");
  const [q, brain, items, { data }, { data: lines }] = await Promise.all([
    searchParams, brainOf(shop.id), products(mine),
    mine.from("lami_chats").select("*, lami_people(*)").order("last_at", { ascending: false }).limit(200),
    mine.from("lami_channels").select("id").eq("status", "connected"),
  ]);
  const all = (data as unknown as Row[] | null) ?? [], real = all.filter((c) => !c.practice);
  const show = SHOW.find((s) => s === q.show) ?? (real.length || !all.length ? "all" : "practice");
  const list = show === "practice" ? all.filter((c) => c.practice) : real.filter((c) => (show === "needs_you" ? c.status === "needs_you" || c.draft : show === "hot" ? c.heat >= 70 && c.status !== "done" : show === "done" ? c.status === "done" : c.status !== "done"));
  const asked = all.find((c) => c.id === q.chat) ?? null, open = asked ?? list[0] ?? null; // a computer shows the first chat by itself; a phone starts with the list
  const [{ data: messages }, { data: orders }] = open
    ? await Promise.all([
        mine.from("lami_messages").select("id, who, text, kind, state, problem, at").eq("chat_id", open.id).order("at", { ascending: false }).limit(120),
        mine.from("lami_orders").select("*").eq("person_id", open.person_id).order("created_at", { ascending: false }).limit(10),
      ])
    : [{ data: null }, { data: null }];
  return (
    <InboxView
      key={`${open?.id ?? "none"}${asked ? "" : "-first"}`} asked={Boolean(asked)} list={list} show={show} open={open} connected={Boolean(lines?.length)} replies={brain.replies}
      counts={{ needs_you: real.filter((c) => c.status === "needs_you" || c.draft).length, hot: real.filter((c) => c.heat >= 70 && c.status !== "done").length, practice: all.length - real.length }}
      messages={((messages as Message[] | null) ?? []).reverse()} orders={(orders as Order[] | null) ?? []} person={(open?.lami_people as Person | undefined) ?? null}
      products={items.map((p) => ({ id: p.id, name: p.name, price: p.price }))}
    />
  );
}
