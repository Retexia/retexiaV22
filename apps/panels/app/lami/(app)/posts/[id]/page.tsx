import { Button } from "@retexia/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Face } from "@/components/lami/face";
import { OtherDesigns } from "@/components/lami/pairs";
import { Result } from "@/components/lami/result";
import { Waiting } from "@/components/lami/waiting";
import { designOf, pairsFor } from "@/lib/lami/business";
import { pageText } from "@/lib/lami/lang";
import { isRunning, ratioOf, TALL } from "@/lib/lami/options";
import { lastJob, left, post as getPost, posts as getPosts, profileOf, requireShop, sweep } from "@/lib/lami/session";
import { voteOf } from "@/lib/lami/taste";
import { fill } from "@/lib/lami/text";

export const metadata: Metadata = { title: "Post" };

/** One address for a post's whole life: being made, ready, approved. People can leave and come back. */
export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { shop, mine } = await requireShop(`/posts/${id}`);
  await sweep(shop.id);
  const post = await getPost(mine, id);
  if (!post) notFound();
  const [job, month, t, { data: made }] = await Promise.all([lastJob(mine, id), left(shop.id), pageText(), mine.from("lami_jobs").select("kind, step, cost_lkr, why:result->why, rating:result->rating").eq("post_id", id).order("created_at", { ascending: false })]);
  const jobs = (made as { kind: string; step: string; cost_lkr: number | null; why: string[] | null; rating: unknown }[] | null) ?? [], now = jobs.find((j) => j.kind !== "video" && j.step === "done"), why = now?.why;
  const version = post.picture_path?.slice(-16, -4) ?? "";

  if (job && isRunning(job.step)) {
    const you = { post: t.wait.you, redo: t.wait.youRedo, video: t.wait.youVideo }[job.kind];
    return <Waiting key={job.id} post={post.id} job={job.id} kind={job.kind} step={job.step} since={job.created_at} you={fill(you, { p: post.product_name })} ratio={ratioOf(post.size)} picture={post.picture_path ? `/media/post/${post.id}?w=800&v=${version}` : null} design={designOf(post.style)?.key ?? null} product={post.product_id ? `/media/product/${post.product_id}?w=800` : null} />;
  }
  const others = shop.post_language === "Sinhala" && post.product_id && post.picture_path ? pairsFor([{ id: post.product_id, name: post.product_name }], [post, ...(await getPosts(mine, 60))], await profileOf(mine), 3) : [];
  return (
    <Result
      key={`${version}${post.video_path ?? ""}`}
      post={{
        id: post.id, status: post.status, product: post.product_name, productId: post.product_id, ratio: ratioOf(post.size), tall: post.size === TALL, version, has: Boolean(post.picture_path),
        caption: post.caption, headline: post.headline, sure: post.sure, words: post.watch_words ?? [], why: Array.isArray(why) ? why : [], cost: jobs.reduce((a, j) => a + Number(j.cost_lkr ?? 0), 0), video: post.video_path ? post.video_path.slice(-16, -4) : null, videoSure: post.video_sure, day: post.day, vote: voteOf(now?.rating),
      }}
      failed={job?.step === "failed" ? { kind: job.kind, problem: job.problem ?? "" } : null}
      redos={month.redos.left}
      more={others.length ? <OtherDesigns pairs={others} /> : null}
    >
      {!post.picture_path && !job ? <><Face size={96} mood="oops" /><h1 className="type-h1 text-ink">{t.result.failed}</h1><Button size="lg" href="/new">{t.nav.make}</Button></> : null}
    </Result>
  );
}
