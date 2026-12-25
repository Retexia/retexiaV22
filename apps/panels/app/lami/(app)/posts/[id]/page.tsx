import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Say } from "@/components/lami/face";
import { Result } from "@/components/lami/result";
import { Waiting } from "@/components/lami/waiting";
import { pageText } from "@/lib/lami/lang";
import { isRunning, ratioOf, TALL } from "@/lib/lami/options";
import { lastJob, left, post as getPost, requireShop, sweep } from "@/lib/lami/session";
import { fill } from "@/lib/lami/text";

export const metadata: Metadata = { title: "Post" };

/** One address for a post's whole life: being made, ready, approved. People can leave and come back. */
export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { shop, mine } = await requireShop(`/posts/${id}`);
  await sweep(shop.id);
  const post = await getPost(mine, id);
  if (!post) notFound();
  const [job, month, t] = await Promise.all([lastJob(mine, id), left(shop.id), pageText()]);
  const version = post.picture_path?.slice(-16, -4) ?? "";

  if (job && isRunning(job.step)) {
    const you = { post: t.wait.you, redo: t.wait.youRedo, video: t.wait.youVideo }[job.kind];
    return <Waiting key={job.id} post={post.id} job={job.id} kind={job.kind} step={job.step} since={job.created_at} you={fill(you, { p: post.product_name })} ratio={ratioOf(post.size)} picture={post.picture_path ? `/media/post/${post.id}?w=800&v=${version}` : null} />;
  }
  return (
    <Result
      key={`${version}${post.video_path ?? ""}`}
      post={{
        id: post.id, status: post.status, product: post.product_name, productId: post.product_id, ratio: ratioOf(post.size), tall: post.size === TALL, version, has: Boolean(post.picture_path),
        caption: post.caption, headline: post.headline, sure: post.sure, words: post.watch_words ?? [], video: post.video_path ? post.video_path.slice(-16, -4) : null, videoSure: post.video_sure, day: post.day,
      }}
      failed={job?.step === "failed" ? { kind: job.kind, problem: job.problem ?? "" } : null}
      redos={month.redos.left}
    >
      {!post.picture_path && !job ? <><Say title={t.result.failed} mood="oops" /><Link href="/new" className="l-main">{t.nav.make}</Link></> : null}
    </Result>
  );
}
