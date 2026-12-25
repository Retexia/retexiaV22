import { Play } from "lucide-react";
import Link from "next/link";
import { Face, Say } from "@/components/lami/face";
import { todayInSriLanka } from "@/lib/lami/day";
import { pageText } from "@/lib/lami/lang";
import type { Job, Post } from "@/lib/lami/db";
import { isRunning, ratioOf } from "@/lib/lami/options";
import { left, posts as getPosts, requireShop, sweep } from "@/lib/lami/session";
import { fill, problemText } from "@/lib/lami/text";

const pic = (p: Post, w: number) => `/media/post/${p.id}?w=${w}&v=${p.picture_path?.slice(-16, -4)}`;

export default async function Home() {
  const { shop, mine } = await requireShop("/");
  await sweep(shop.id);
  const [all, month, t, { data: jobs }] = await Promise.all([
    getPosts(mine), left(shop.id), pageText(),
    mine.from("lami_jobs").select("id, post_id, kind, step, problem, created_at").order("created_at", { ascending: false }).limit(60),
  ]);
  const newest = new Map<string, Job>();
  for (const j of (jobs as Job[] | null) ?? []) if (!newest.has(j.post_id)) newest.set(j.post_id, j);
  const working = all.filter((p) => isRunning(newest.get(p.id)?.step));
  const busy = new Set(working.map((p) => p.id));
  const waiting = all.filter((p) => p.status === "ready" && p.picture_path && !busy.has(p.id));
  const failed = all.filter((p) => !p.picture_path && !busy.has(p.id)).slice(0, 2);
  const today = todayInSriLanka();
  const next = all.filter((p) => p.status === "approved" && p.day && p.day >= today).sort((a, b) => a.day!.localeCompare(b.day!)).slice(0, 6);
  const n = waiting.length;

  return (
    <div className="grid gap-8">
      <Say title={all.length === 0 ? t.home.first : fill(t.home.hi, { name: shop.name })} mood={n ? "happy" : "hi"}>
        {all.length === 0 ? t.home.firstSub : n === 0 ? t.home.none : n === 1 ? t.home.one : fill(t.home.many, { n })}
      </Say>

      {working.length ? (
        <section className="grid gap-3">
          <h2 className="l-h2">{t.home.working}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {working.map((p) => {
              const j = newest.get(p.id)!;
              return (
                <Link key={p.id} href={`/posts/${p.id}`} className="flex items-center gap-4 rounded-[28px] bg-white p-4">
                  <Face size={56} mood={j.step === "drawing" ? "draw" : j.step === "checking" ? "check" : "think"} />
                  <span className="min-w-0"><span className="block truncate font-semibold">{p.product_name}</span><span className="l-note">{j.step === "drawing" ? (j.kind === "video" ? t.wait.s2v : t.wait.s2) : j.step === "checking" ? t.wait.s3 : t.wait.s1}…</span></span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {n ? (
        <section className="grid gap-3">
          <h2 className="l-h2">{t.home.waiting}</h2>
          <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {waiting.map((p, i) => (
              <Link key={p.id} href={`/posts/${p.id}`} className="block rounded-[28px] bg-white p-2.5 pb-4 transition-transform hover:-translate-y-0.5">
                <span className="l-pic !rounded-[20px]" style={{ aspectRatio: Math.max(ratioOf(p.size), 4 / 5) }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
                  <img src={pic(p, 800)} alt="" loading={i ? "lazy" : "eager"} style={{ objectPosition: "top" }} />
                  {p.video_path ? <span className="absolute right-3 bottom-3 grid size-12 place-items-center rounded-full bg-white text-[var(--l-blue)]"><Play size={22} fill="currentColor" aria-label={t.result.video} /></span> : null}
                </span>
                <span className="mt-3 flex items-center justify-between gap-3 px-2"><span className="line-clamp-2 min-w-0 leading-snug font-semibold">{p.product_name}</span><span className="flex-none rounded-full bg-[var(--l-blue)] px-4 py-2 leading-tight font-semibold text-white">{t.home.look}</span></span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {failed.length ? (
        <section className="grid gap-3">
          <h2 className="l-h2">{t.home.failed}</h2>
          {failed.map((p) => (
            <Link key={p.id} href={`/posts/${p.id}`} className="flex items-center gap-4 rounded-[28px] bg-white p-4"><Face size={48} mood="oops" /><span className="min-w-0"><span className="block font-semibold">{p.product_name}</span><span className="l-note block">{problemText(t, newest.get(p.id)?.problem)}</span></span></Link>
          ))}
        </section>
      ) : null}

      {next.length ? (
        <section className="grid gap-3">
          <h2 className="l-h2">{t.home.next}</h2>
          <div className="l-row">
            {next.map((p) => (
              <Link key={p.id} href={`/posts/${p.id}`} className="block rounded-[24px] bg-white p-2 pb-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
                <span className="l-pic !rounded-[18px]" style={{ aspectRatio: "4 / 5" }}><img src={pic(p, 400)} alt={p.product_name} loading="lazy" style={{ objectPosition: "top" }} /></span>
                <span className="mt-2 block px-2 font-semibold tabular-nums">{t.month[Number(p.day!.slice(5, 7)) - 1]} {Number(p.day!.slice(8))}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="grid gap-3">
        <h2 className="l-h2">{t.home.left}</h2>
        <dl className="grid grid-cols-3 rounded-[28px] bg-white py-5 text-center">
          {([[t.home.posts, month.posts], [t.home.redos, month.redos], [t.home.videos, month.videos]] as const).map(([label, v]) => (
            <div key={label} className="flex flex-col-reverse px-1"><dt className="text-[15px] font-semibold">{label} <span className="l-note block font-normal">{fill(t.home.of, { n: v.limit })}</span></dt><dd className="text-[34px] leading-tight font-semibold tabular-nums [font-family:var(--l-head)]">{v.left}</dd></div>
          ))}
        </dl>
      </section>
      <div className="lg:max-w-[420px]"><Link href="/new" className="l-main">{t.home.button}</Link></div>
    </div>
  );
}
