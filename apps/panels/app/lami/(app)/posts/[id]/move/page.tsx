import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Say } from "@/components/lami/face";
import { MoveForm } from "@/components/lami/move-form";
import { pageText } from "@/lib/lami/lang";
import { isRunning, TALL } from "@/lib/lami/options";
import { lastJob, left, post as getPost, requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Make it move" };

export default async function MovePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { shop, mine } = await requireShop(`/posts/${id}/move`);
  const post = await getPost(mine, id);
  if (!post) notFound();
  const [job, month, t] = await Promise.all([lastJob(mine, id), left(shop.id), pageText()]);
  if (!post.picture_path || isRunning(job?.step)) redirect(`/posts/${id}`);
  const picture = `/media/post/${post.id}?w=800&v=${post.picture_path.slice(-16, -4)}`;

  if (post.size !== TALL) {
    return (
      <div className="grid max-w-[640px] gap-5">
        <Say title={t.move.notTall}>{t.move.notTallSub}</Say>
        <Link href={`/new?size=tall${post.product_id ? `&product=${post.product_id}` : ""}`} className="l-main">{t.move.makeTall}</Link>
        <Link href={`/posts/${post.id}`} className="l-link mx-auto">{t.common.back}</Link>
      </div>
    );
  }
  return <MoveForm post={post.id} name={post.headline || post.product_name} picture={picture} left={month.videos.left} />;
}
