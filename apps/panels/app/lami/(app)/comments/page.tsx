import type { Metadata } from "next";
import { Soon } from "@/components/lami/soon";
import { pageText } from "@/lib/lami/lang";

export const metadata: Metadata = { title: "Comments" };

export default async function CommentsPage() {
  const t = await pageText();
  const c = t.comments;
  return <Soon say={c.say} sub={c.sub} tag={t.common.waitingMeta} points={[c.l1, c.l2, c.l3]} empty={c.empty} />;
}
