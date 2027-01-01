import { Badge, Button, Card } from "@retexia/ui";
import { LinkTabs } from "@retexia/ui/admin";
import { Play, Plus, ThumbsDown, ThumbsUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Face } from "@/components/lami/face";
import { KeepFresh, Pic } from "@/components/lami/panel/bits";
import type { Job } from "@/lib/lami/db";
import { pageLang, pageT } from "@/lib/lami/lang";
import { isRunning, ratioOf } from "@/lib/lami/options";
import { posts as getPosts, requireShop, sweep } from "@/lib/lami/session";
import { voteOf } from "@/lib/lami/taste";
import { shortDay, when } from "@/lib/lami/words";

export const metadata: Metadata = { title: "All posts" };

export default async function PostsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { shop, mine } = await requireShop("/posts");
  await sweep(shop.id);
  const [q, t, lang, all, { data }] = await Promise.all([searchParams, pageT(), pageLang(), getPosts(mine, 200), mine.from("lami_jobs").select("id, post_id, kind, step, problem, created_at, rating:result->rating").order("created_at", { ascending: false }).limit(200)]);
  const step = new Map<string, string>();
  const vote = new Map<string, number>();
  for (const j of (data as (Job & { rating: unknown })[] | null) ?? []) {
    if (!step.has(j.post_id)) step.set(j.post_id, j.step);
    if (j.kind !== "video" && j.step === "done" && !vote.has(j.post_id)) vote.set(j.post_id, voteOf(j.rating)?.v ?? 0); // the picture that is there now
  }
  const state = (p: (typeof all)[number]) => isRunning(step.get(p.id)) ? "working" : !p.picture_path ? "failed" : p.status === "approved" ? "approved" : "waiting";
  const show = q.show ?? "all", list = all.filter((p) => show === "all" ? state(p) !== "failed" : show === "video" ? p.video_path : state(p) === show);
  const tab = (value: string, label: string, n?: number) => ({ href: `/posts?show=${value}`, label, active: show === value, count: n || null });
  const label = { working: [t("Lami is working", "ලාමි වැඩ"), "brand"], failed: [t("Didn't work", "හරි ගියේ නෑ"), "danger"], approved: [t("Approved", "අනුමතයි"), "success"], waiting: [t("Needs your yes", "අවසරය ඕන"), "warning"] } as const;
  return (
    <div className="grid gap-5">
      {all.some((p) => state(p) === "working") ? <KeepFresh seconds={12} /> : null}
      <header className="flex flex-wrap items-end justify-between gap-4"><div className="grid gap-1"><h1 className="type-h1 text-ink">{t("All posts", "ඔක්කොම පෝස්ට්")}</h1><p className="type-body text-ink-muted">{t("Every picture and video Lami made for you.", "ලාමි ඔයාට හදපු හැම පින්තූරයක්ම, වීඩියෝවක්ම.")}</p></div><Button href="/new" icon={<Plus aria-hidden size={16} />}>{t("New post", "අලුත් පෝස්ට්")}</Button></header>
      <LinkTabs label={t("Which posts", "මොන පෝස්ට්ද")} items={[tab("all", t("All", "ඔක්කොම")), tab("waiting", t("Needs your yes", "අවසරය ඕන"), all.filter((p) => state(p) === "waiting").length), tab("approved", t("Approved", "අනුමතයි")), tab("video", t("Videos", "වීඩියෝ")), tab("failed", t("Didn't work", "හරි ගියේ නෑ"))]} />
      {list.length ? (
        <div className="grid grid-cols-2 items-start gap-4 md:grid-cols-3 xl:grid-cols-4">
          {list.map((p) => {
            const s = label[state(p)];
            return (
              <Link key={p.id} href={`/posts/${p.id}`} className="group rounded-lg focus-visible:focus-ring"><Card padded={false} className="overflow-hidden transition-hover group-hover:border-line-strong">
                <span className="relative block">{p.picture_path ? <Pic src={`/media/post/${p.id}?w=800&v=${p.picture_path.slice(-16, -4)}`} alt={p.headline || p.product_name} ratio={String(Math.max(ratioOf(p.size), 4 / 5))} className="w-full" /> : <span className="grid aspect-[4/5] place-items-center bg-surface-sunk"><Face size={64} mood={state(p) === "working" ? "draw" : "oops"} /></span>}{p.video_path ? <span className="absolute right-2 bottom-2 grid size-10 place-items-center rounded-full bg-white text-[#1d4fbe]"><Play aria-label={t("Video", "වීඩියෝ")} size={18} fill="currentColor" /></span> : null}</span>
                <span className="grid gap-1.5 p-3"><span className="line-clamp-2 type-label text-ink">{p.headline || p.product_name}</span><span className="flex flex-wrap items-center gap-2"><Badge tone={s[1]}>{s[0]}</Badge>{vote.get(p.id) ? vote.get(p.id)! > 0 ? <ThumbsUp aria-label={t("You love it", "ඔයා ආසයි")} size={16} className="text-brand" /> : <ThumbsDown aria-label={t("Not for you", "ආස නෑ")} size={16} className="text-ink-muted" /> : null}<span className="type-small text-ink-muted">{p.day && p.status === "approved" ? shortDay(p.day, lang) : when(p.created_at, lang)}</span></span></span>
              </Card></Link>
            );
          })}
        </div>
      ) : <Card className="flex flex-wrap items-center gap-5 !p-6"><Face size={64} /><p className="min-w-0 flex-1 basis-60 type-h3 text-ink">{t("Nothing here yet. Shall we make one?", "මෙතන තාම මුකුත් නෑ. එකක් හදමුද?")}</p><Button href="/new">{t("New post", "අලුත් පෝස්ට්")}</Button></Card>}
    </div>
  );
}
