import type { Metadata } from "next";
import { CommentsView } from "@/components/lami/panel/comments";
import { brainOf, type Comment } from "@/lib/lami/manager";
import { requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Comments" };
export const maxDuration = 120;

export default async function CommentsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { shop, mine } = await requireShop("/comments");
  const [q, brain, { data }, { data: lines }] = await Promise.all([
    searchParams, brainOf(shop.id),
    mine.from("lami_comments").select("*").order("at", { ascending: false }).limit(300),
    mine.from("lami_channels").select("id").in("kind", ["facebook", "instagram"]).eq("status", "connected"),
  ]);
  const all = (data as Comment[] | null) ?? [], real = all.filter((c) => !c.practice), waits = (c: Comment) => ["waiting", "suggested", "needs_you"].includes(c.action);
  const show = ["waiting", "done", "practice"].includes(q.show ?? "") ? q.show! : real.length || !all.length ? "waiting" : "practice";
  return <CommentsView list={show === "practice" ? all.filter((c) => c.practice) : real.filter((c) => (show === "done" ? !waits(c) : waits(c)))} show={show} connected={Boolean(lines?.length)} brain={{ comments: brain.comments, comment_rules: brain.comment_rules }} counts={{ waiting: real.filter(waits).length, practice: all.length - real.length }} />;
}
