import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Say } from "@/components/lami/face";
import type { Post } from "@/lib/lami/db";
import { todayInSriLanka } from "@/lib/lami/day";
import { pageText } from "@/lib/lami/lang";
import { requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Calendar" };

const month = (y: number, m: number) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);

export default async function Calendar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { mine } = await requireShop("/calendar");
  const t = await pageText();
  const today = todayInSriLanka();
  const asked = (await searchParams).m;
  const at = asked && /^20\d{2}-(0[1-9]|1[0-2])$/.test(asked) ? asked : today.slice(0, 7);
  const [y, m] = [Number(at.slice(0, 4)), Number(at.slice(5)) - 1];
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
  const { data } = await mine.from("lami_posts").select("id, product_name, picture_path, day").eq("status", "approved").gte("day", `${at}-01`).lte("day", `${at}-${days}`).order("day");
  const list = (data as Pick<Post, "id" | "product_name" | "picture_path" | "day">[] | null) ?? [];
  const byDay = new Map<string, typeof list>();
  for (const p of list) byDay.set(p.day!, [...(byDay.get(p.day!) ?? []), p]);
  const pic = (p: (typeof list)[number], w: number) => `/media/post/${p.id}?w=${w}&v=${p.picture_path?.slice(-16, -4)}`;
  const arrow = "grid size-12 place-items-center rounded-full bg-white hover:bg-[var(--l-sky)]";

  return (
    <div className="grid gap-6">
      <Say title={t.calendar.say}>{t.calendar.note}</Say>
      <div className="flex items-center justify-between gap-3">
        <Link href={`/calendar?m=${month(y, m - 1)}`} aria-label={t.calendar.prev} className={arrow}><ChevronLeft aria-hidden /></Link>
        <h2 className="text-center text-[22px] font-semibold">{t.month[m]} {y}</h2>
        <Link href={`/calendar?m=${month(y, m + 1)}`} aria-label={t.calendar.next} className={arrow}><ChevronRight aria-hidden /></Link>
      </div>
      <div className="rounded-[28px] bg-white p-2.5 md:p-5">
        <div className="grid grid-cols-7 gap-1 md:gap-2" aria-hidden="true">
          {t.weekday.map((d, i) => <span key={i} className="l-note pb-1 text-center font-semibold">{d}</span>)}
        </div>
        <ol className="grid grid-cols-7 gap-1 md:gap-2">
          {Array.from({ length: days }, (_, i) => {
            const day = `${at}-${String(i + 1).padStart(2, "0")}`;
            const mineToday = byDay.get(day) ?? [];
            const first = mineToday[0];
            const label = <span className="absolute top-1 left-1 z-10 grid h-6 min-w-6 place-items-center rounded-full px-1 text-[13px] font-semibold tabular-nums md:top-1.5 md:left-1.5" style={day === today ? { background: "var(--l-blue)", color: "#fff" } : first ? { background: "#fff" } : { color: "var(--l-soft)" }}>{i + 1}</span>;
            return (
              <li key={day} className="relative overflow-hidden rounded-[12px] md:rounded-[16px]" style={{ aspectRatio: "4 / 5", background: "var(--l-mist)", gridColumnStart: i === 0 ? lead + 1 : undefined }} aria-current={day === today ? "date" : undefined}>
                {label}
                {first ? (
                  <Link href={`/posts/${first.id}`} aria-label={`${i + 1} ${t.month[m]}: ${first.product_name}`} className="block h-full">
                    {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
                    <img src={pic(first, 400)} alt="" loading="lazy" className="size-full object-cover object-top" />
                    {mineToday.length > 1 ? <span className="absolute right-1 bottom-1 rounded-full bg-[var(--l-ink)] px-2 text-[13px] font-semibold text-white">+{mineToday.length - 1}</span> : null}
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
      {list.length ? (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {list.map((p) => (
            <li key={p.id}>
              <Link href={`/posts/${p.id}`} className="flex items-center gap-4 rounded-[24px] bg-white p-2.5 hover:bg-[var(--l-sky)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
                <img src={pic(p, 160)} alt="" loading="lazy" className="size-16 flex-none rounded-[16px] object-cover object-top" />
                <span className="min-w-0"><span className="block truncate font-semibold">{p.product_name}</span><span className="l-note">{p.day === today ? t.calendar.today : `${t.month[m]} ${Number(p.day!.slice(8))}`}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-[28px] bg-white p-6 text-center"><p className="text-[19px] font-semibold">{t.calendar.empty}</p><p className="mt-1 text-[var(--l-soft)]">{t.calendar.emptySub}</p></div>
      )}
      <div className="lg:max-w-[420px]"><Link href="/new" className="l-main">{t.home.button}</Link></div>
    </div>
  );
}
