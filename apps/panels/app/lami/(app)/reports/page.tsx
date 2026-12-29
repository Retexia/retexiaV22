import { Card } from "@retexia/ui";
import { LinkTabs } from "@retexia/ui/admin";
import type { Metadata } from "next";
import { Face } from "@/components/lami/face";
import { Days } from "@/components/lami/panel/chart";
import { pageT } from "@/lib/lami/lang";
import { numbers } from "@/lib/lami/manager";
import { products, requireShop } from "@/lib/lami/session";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { shop, mine } = await requireShop("/reports");
  const q = await searchParams, span = q.days === "7" ? 7 : q.days === "90" ? 90 : 30;
  const [t, n, items, { data: orders }] = await Promise.all([pageT(), numbers(shop.id, span), products(mine), mine.from("lami_orders").select("product_name, qty").eq("practice", false).neq("status", "cancelled").gte("created_at", new Date(new Date().getTime() - span * 86_400_000).toISOString()).limit(5000)]);
  const best = new Map<string, number>();
  for (const o of (orders as { product_name: string; qty: number }[] | null) ?? []) best.set(o.product_name, (best.get(o.product_name) ?? 0) + o.qty);
  const top = [...best].sort((a, b) => b[1] - a[1]).slice(0, 5), answered = n.by_lami + n.by_owner, share = answered ? Math.round((n.by_lami / answered) * 100) : 0;
  const cost = Number(n.cost_pictures) + Number(n.cost_thinking), rs = (v: number) => `Rs ${v.toLocaleString("en-LK", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
  const quiet = !n.messages && !n.orders && !n.comments;
  // Only what these numbers really show; nothing is guessed.
  const advice = [
    n.messages && share < 60 ? t("You still answer most messages yourself. Teach me your common answers and I can take more.", "තාම වැඩි මැසේජ් වලට උත්තර දෙන්නේ ඔයා. නිතර අහන දේවල් කියලා දුන්නොත් මට වැඩිය කරන්න පුළුවන්.") : "",
    top[0] ? t(`${top[0][0]} sells best. Let's make more posts about it.`, `වැඩියෙන්ම යන්නේ ${top[0][0]}. ඒ ගැන තව පෝස්ට් දාමු.`) : "",
    n.posts < span / 7 ? t(`I made ${n.posts} posts in ${span} days. That's less than one a week. Shall I plan the week?`, `දවස් ${span}ට හැදුවේ පෝස්ට් ${n.posts}යි. ඒ කියන්නේ සතියට එකකටත් අඩුයි. සතිය සැලසුම් කරන්නද?`) : "",
    items.some((p) => !p.price) ? t("Some products have no price. Customers ask that first.", "සමහර බඩු වලට මිලක් නෑ. කස්ටමර්ස්ලා මුලින්ම අහන්නේ ඒක.") : "",
  ].filter(Boolean);
  const stat = (label: string, value: string | number, hint?: string) => <Card key={label} className="grid content-start gap-1 !p-5"><p className="type-small text-ink-muted">{label}</p><p className="font-display text-[30px] leading-tight text-ink tabular-nums">{value}</p>{hint ? <p className="type-small text-ink-muted">{hint}</p> : null}</Card>;
  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4"><div className="grid gap-1"><h1 className="type-h1 text-ink">{t("Reports", "රිපෝට්")}</h1><p className="type-body text-ink-muted">{t("Real numbers only. Practice chats are not counted.", "ඇත්ත ගණන් විතරයි. පුහුණු චැට් ගණන් ගන්නේ නෑ.")}</p></div><LinkTabs label={t("Time", "කාලය")} items={[7, 30, 90].map((d) => ({ href: `/reports?days=${d}`, label: t(`${d} days`, `දවස් ${d}`), active: span === d }))} /></header>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stat(t("Customer messages", "කස්ටමර් මැසේජ්"), n.messages, t(`from ${n.chats} people`, `${n.chats} දෙනෙක්ගෙන්`))}
        {stat(t("Answered by Lami", "ලාමි දුන්න උත්තර"), n.by_lami, answered ? t(`${share}% of all answers`, `මුළු උත්තර වලින් ${share}%`) : undefined)}
        {stat(t("Orders", "ඕඩර්ස්"), n.orders, n.chats ? t(`${Math.round((n.orders / n.chats) * 100)} from every 100 people`, `100 දෙනෙක්ගෙන් ${Math.round((n.orders / n.chats) * 100)}යි`) : undefined)}
        {stat(t("Comments answered", "උත්තර දුන්න කමෙන්ට්"), n.comments_answered, t(`${n.comments_hidden} hidden`, `${n.comments_hidden}ක් හැංගුවා`))}
        {stat(t("Posts made", "හදපු පෝස්ට්"), n.posts)}
        {stat(t("Videos made", "හදපු වීඩියෝ"), n.videos)}
        {stat(t("Real cost", "ඇත්ත වියදම"), rs(cost), t(`pictures ${rs(Number(n.cost_pictures))}, answers ${rs(Number(n.cost_thinking))}`, `පින්තූර ${rs(Number(n.cost_pictures))}, උත්තර ${rs(Number(n.cost_thinking))}`))}
        {stat(t("Cost of one order", "ඕඩර් එකකට වියදම"), n.orders ? rs(cost / n.orders) : "–")}
      </div>
      <Card as="section" className="grid gap-4 !p-5"><h2 className="type-h3 text-ink">{t("Messages and answers, day by day", "දවසින් දවස මැසේජ් සහ උත්තර")}</h2>{quiet ? <p className="grid h-40 place-items-center text-center type-body text-ink-muted">{t("No real messages yet. This fills up after your page is connected.", "තාම ඇත්ත මැසේජ් නෑ. පේජ් එක සම්බන්ධ කළාම මේක පිරෙනවා.")}</p> : <Days days={n.days} />}</Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card as="section" className="grid content-start gap-4 !p-5"><h2 className="type-h3 text-ink">{t("What Lami would do", "ලාමි කරන්න කියන දේ")}</h2>{advice.length ? <ul className="grid gap-3">{advice.map((a) => <li key={a} className="flex items-start gap-3 type-body text-ink"><Face size={28} />{a}</li>)}</ul> : <p className="type-body text-ink-muted">{t("Everything looks good. Keep going!", "ඔක්කොම හොඳයි. දිගටම කරගෙන යමු!")}</p>}<p className="type-small text-ink-muted">{t("Which post to boost: I can tell you after Meta's approval, from your page's own results. I never spend money without your yes.", "මොන පෝස්ට් එකද boost කරන්නේ කියලා Meta අනුමැතියෙන් පස්සේ ඔයාගේම ප්‍රතිඵල බලලා කියන්නම්. ඔයා හරි කියනකන් සල්ලි වියදම් කරන්නේ නෑ.")}</p></Card>
        <Card as="section" className="grid content-start gap-4 !p-5"><h2 className="type-h3 text-ink">{t("Best sellers", "වැඩියෙන්ම යන බඩු")}</h2>{top.length ? <ol className="grid gap-3">{top.map(([name, qty]) => <li key={name} className="grid gap-1"><span className="flex justify-between gap-3 type-body text-ink"><span className="truncate">{name}</span><span className="tabular-nums">{qty}</span></span><span className="h-2 rounded-full bg-surface-sunk" aria-hidden><span className="block h-full rounded-full bg-brand" style={{ width: `${(qty / top[0]![1]) * 100}%` }} /></span></li>)}</ol> : <p className="type-body text-ink-muted">{t("No orders in this time.", "මේ කාලේ ඕඩර්ස් නෑ.")}</p>}</Card>
      </div>
    </div>
  );
}
