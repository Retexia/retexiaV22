import { Badge, Button } from "@retexia/ui";
import { StatCard } from "@retexia/ui/admin";
import { Sparkles } from "lucide-react";
import { Section } from "@/components/feeder/auto-comment/shared";
import { rs } from "@/components/feeder/scale/labels";
import { SuggestionList } from "@/components/feeder/scale/suggestions";
import { TrendChart } from "@/components/feeder/scale/trend-chart";
import { getScaleState, latestBrief, lingoOrders, loadProducts, loadScaleData, requireScalePage } from "@/lib/feeder/scale/data";
import { lives, top } from "@/lib/feeder/scale/learn";
import { toItem, totals, tree, trend, VERDICT, winnersAndLeaks, type Money } from "@/lib/feeder/scale/view";

export const metadata = { title: "Scale" };
export const maxDuration = 60;

/** Overview: today / yesterday / 7 / 30 days against the target, the trend, the morning brief, what to do next. */
export default async function ScaleOverview() {
  const { user } = await requireScalePage("/scale");
  const state = await getScaleState(user.id);
  const s = state.settings;
  const now = new Date();
  const [data, brief, orders, { products, links }] = await Promise.all([
    loadScaleData(user.id, state.watched.map((a) => a.id), now),
    latestBrief(user.id),
    lingoOrders(user.id, new Date(now.getTime() - 7 * 86_400_000).toISOString()),
    loadProducts(user.id),
  ]);
  const t = totals(data, s, now);
  const nodes = tree(data, s, now, orders);
  const { leaks, waste } = winnersAndLeaks(nodes, s);
  // The overall winners of every ad account, last 30 days.
  const winners = top(lives({ accounts: data.accounts, objects: data.objects, days: data.days, products, links }, s, now, 30), s, 5);
  const open = data.actions.filter((a) => a.status === "suggested").sort((a, b) => b.score - a.score);
  let orders7 = 0;
  for (const v of orders.values()) orders7 += v.orders;

  const tone = (m: Money) => (m.cost === null ? (m.spend >= s.target ? "danger" : "neutral") : m.cost <= s.target ? "success" : m.cost <= s.target * 1.3 ? "warning" : "danger");
  const hint = (m: Money, vs?: Money) => {
    const base = m.spend ? `${m.results.toLocaleString("en-US")} result${m.results === 1 ? "" : "s"} for ${rs(m.spend)}` : "No spend";
    if (!vs || m.cost === null || vs.cost === null) return base;
    const d = Math.round(((m.cost - vs.cost) / vs.cost) * 100);
    return `${base} · ${d === 0 ? "same as" : d < 0 ? `${-d}% cheaper than` : `${d}% dearer than`} the week before`;
  };
  const card = (label: string, m: Money, vs?: Money) => (
    <StatCard label={label} value={m.cost !== null ? rs(m.cost) : m.spend ? "No results" : "–"} tone={tone(m)} hint={hint(m, vs)} />
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {card("Today, a result", t.today)}
        {card("Yesterday, a result", t.y)}
        {card("Last 7 days, a result", t.d7, t.p7)}
        {card("Last 30 days, a result", t.d30)}
      </div>

      {brief ? (
        <Section
          title="This morning's brief"
          description={new Date(`${brief.day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
          aside={<Sparkles aria-hidden size={18} strokeWidth={1.5} className="text-brand" />}
        >
          <p className="type-body text-ink">{brief.summary}</p>
          {brief.tips.length ? (
            <ol className="flex list-decimal flex-col gap-1.5 pl-5 type-body text-ink">
              {brief.tips.map((x, i) => <li key={i}>{x}</li>)}
            </ol>
          ) : null}
        </Section>
      ) : null}

      <Section title="Last 30 days" description={`Your target: ${rs(s.target)} a result (leads and WhatsApp chats).`}>
        <TrendChart days={trend(data, s, now, 30)} target={s.target} />
      </Section>

      <Section
        title="Do this next"
        description={open.length ? "The most important first. Every change can be undone." : undefined}
        aside={open.length > 3 ? <Button size="sm" variant="secondary" href="/scale/suggestions">All {open.length} suggestions</Button> : null}
      >
        <SuggestionList items={open.slice(0, 3).map((a) => toItem(a, s, state.enabled))} empty={state.watched.length ? undefined : "Choose your ad accounts in Settings and press Sync now."} />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          title="Top winners"
          description="All your ad accounts, last 30 days, cheapest result first (steadied by how many results). Make more like these."
          aside={winners.length ? <Button size="sm" variant="secondary" href="/scale/winners">Top 10</Button> : null}
        >
          {winners.length ? (
            <ul className="flex flex-col divide-y divide-line">
              {winners.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-4 shrink-0 type-caption tabular-nums text-ink-muted">{a.rank}</span>
                    {a.thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.thumb} alt="" className="size-10 shrink-0 rounded-sm object-cover" loading="lazy" referrerPolicy="no-referrer" />
                    ) : null}
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate type-small text-ink">{a.name}</span>
                      <span className="truncate type-caption text-ink-muted">{[`${a.win.results} results`, a.product, a.account].filter(Boolean).join(" · ")}</span>
                    </div>
                  </div>
                  <span className="shrink-0 type-label tabular-nums text-ink">{rs(a.win.cost)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="type-small text-ink-muted">No ad brought 2 or more results in the last 30 days yet.</p>
          )}
        </Section>
        <Section title="Where money leaks" description={waste ? `About ${rs(waste)} this week went on results above your target, or on none.` : "Last 7 days, over 1.5× your target."}>
          {leaks.length ? (
            <ul className="flex flex-col divide-y divide-line">
              {leaks.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate type-small text-ink">{a.name}</span>
                    <span className="type-caption text-ink-muted">{rs(a.d7.spend)} spent · {a.d7.results ? `${a.d7.results} results` : "no results"}</span>
                  </div>
                  <span className="flex shrink-0 items-center gap-2">
                    <Badge tone={VERDICT[a.verdict].tone}>{VERDICT[a.verdict].label}</Badge>
                    <span className="type-label tabular-nums text-ink">{a.d7.cost !== null ? rs(a.d7.cost) : "None"}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="type-small text-ink-muted">Nothing is losing money this week.</p>
          )}
        </Section>
      </div>

      {orders7 ? (
        <Section title="WhatsApp orders from your ads" description="Confirmed Lingo Feeder orders in the last 7 days, matched to the ad the customer came from.">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Orders" value={orders7.toLocaleString("en-US")} />
            <StatCard label="Ad spend per order" value={rs(t.d7.spend / orders7)} hint="All spend, last 7 days" />
            <StatCard label="Results per order" value={(t.d7.results / orders7).toFixed(1)} hint="Leads and chats it took for one order" />
          </div>
        </Section>
      ) : null}
    </div>
  );
}
