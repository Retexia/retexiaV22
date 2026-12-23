import { Badge, Button } from "@retexia/ui";
import { StatCard } from "@retexia/ui/admin";
import { Sparkles } from "lucide-react";
import { Section } from "@/components/feeder/auto-comment/shared";
import { AccountsBoard } from "@/components/feeder/scale/accounts-board";
import { rs } from "@/components/feeder/scale/labels";
import { SuggestionList } from "@/components/feeder/scale/suggestions";
import { TrendChart } from "@/components/feeder/scale/trend-chart";
import { getScaleState, latestBrief, leadOrders, loadProducts, loadScaleData, requireScalePage } from "@/lib/feeder/scale/data";
import { localDay } from "@/lib/feeder/scale/rules";
import { lives, top } from "@/lib/feeder/scale/learn";
import { accountBoard, toItem, totals, tree, trend, VERDICT, winnersAndLeaks, type Money } from "@/lib/feeder/scale/view";

export const metadata = { title: "Scale" };
export const maxDuration = 60;

/** Overview (lead campaigns): today / yesterday / 7 / 30 days against the target, every ad account, the brief, what to do next. */
export default async function ScaleOverview() {
  const { user } = await requireScalePage("/scale");
  const state = await getScaleState(user.id);
  const s = state.settings;
  const now = new Date();
  const [data, brief, orders, { products, links }] = await Promise.all([
    loadScaleData(user.id, state.watched.map((a) => a.id), now),
    latestBrief(user.id),
    leadOrders(user.id, new Date(now.getTime() - 30 * 86_400_000).toISOString()),
    loadProducts(user.id),
  ]);
  const t = totals(data, s, now);
  const nodes = tree(data, s, now);
  const board = accountBoard(data, s, state.watched, now, orders);
  const accountName = new Map(state.watched.map((a) => [a.id, a.name ?? `act_${a.id}`]));
  const campaignName = new Map(data.objects.filter((o) => o.level === "campaign").map((o) => [o.id, o.name ?? "Campaign"]));
  // The brief is written once a day; an older one says so.
  const today = localDay(now, state.watched[0]?.timezone ?? "Asia/Colombo");
  const briefToday = brief?.day === today;
  const { leaks, waste } = winnersAndLeaks(nodes, s);
  // The overall winners of every ad account, last 30 days.
  const winners = top(lives({ accounts: data.accounts, objects: data.objects, days: data.days, products, links }, s, now, 30), s, 5);
  const open = data.actions.filter((a) => a.status === "suggested").sort((a, b) => b.score - a.score);
  const leads = (k: number) => `${k.toLocaleString("en-US")} lead${k === 1 ? "" : "s"}`;

  const tone = (m: Money) => (m.cost === null ? (m.spend >= s.target ? "danger" : "neutral") : m.cost <= s.target ? "success" : m.cost <= s.target * 1.3 ? "warning" : "danger");
  const hint = (m: Money, vs?: Money) => {
    const base = m.spend ? `${leads(m.results)} for ${rs(m.spend)}` : "No spend";
    if (!vs || m.cost === null || vs.cost === null) return base;
    const d = Math.round(((m.cost - vs.cost) / vs.cost) * 100);
    return `${base} · ${d === 0 ? "same as" : d < 0 ? `${-d}% cheaper than` : `${d}% dearer than`} the week before`;
  };
  const card = (label: string, m: Money, vs?: Money) => (
    <StatCard label={label} value={m.cost !== null ? rs(m.cost) : m.spend ? "No leads" : "–"} tone={tone(m)} hint={hint(m, vs)} />
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {card("Today, a lead", t.today)}
        {card("Yesterday, a lead", t.y)}
        {card("Last 7 days, a lead", t.d7, t.p7)}
        {card("Last 30 days, a lead", t.d30)}
      </div>

      <Section
        title="Your ad accounts"
        description={`Lead campaigns only. Cost per lead against your ${rs(s.target)} target: green under it, amber up to 30% over, red more. Press an account for its campaigns and suggestions.`}
      >
        {board.length ? <AccountsBoard accounts={board} target={s.target} hasOrders={orders !== null} /> : <p className="type-small text-ink-muted">Choose your ad accounts in Settings and press Sync now.</p>}
      </Section>

      {brief ? (
        <Section
          title={briefToday ? "This morning's brief" : "Latest brief"}
          description={`${new Date(`${brief.day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}${briefToday ? "" : " · today's is written after the next check, from fresh numbers"}`}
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

      <Section title="Last 30 days" description={`All accounts, lead campaigns. Your target: ${rs(s.target)} a lead. Days with no spend are left empty.`}>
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
          description="All your ad accounts, last 30 days: the cheapest leads first (an ad with more leads ranks above a lucky one). Make more like these."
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
                      <span className="truncate type-caption text-ink-muted">{[leads(a.win.results), a.product, a.account].filter(Boolean).join(" · ")}</span>
                    </div>
                  </div>
                  <span className="shrink-0 text-right">
                    <span className="block type-label tabular-nums text-ink">{rs(a.win.cost)}</span>
                    <span className="block type-caption text-ink-muted">a lead</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="type-small text-ink-muted">No ad brought 2 or more results in the last 30 days yet.</p>
          )}
        </Section>
        <Section title="Where money leaks" description={waste ? `Last 7 days: about ${rs(waste)} went on leads above your ${rs(s.target)} target, or on none.` : "Last 7 days, over 1.5× your target."}>
          {leaks.length ? (
            <ul className="flex flex-col divide-y divide-line">
              {leaks.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate type-small text-ink">{a.name}</span>
                    <span className="truncate type-caption text-ink-muted">{[accountName.get(a.account_id), campaignName.get(a.campaign_id ?? "")].filter(Boolean).join(" · ")}</span>
                    <span className="type-caption text-ink-muted">{rs(a.d7.spend)} spent · {a.d7.results ? leads(a.d7.results) : "no leads"}</span>
                  </div>
                  <span className="flex shrink-0 items-center gap-2">
                    <Badge tone={VERDICT[a.verdict].tone}>{VERDICT[a.verdict].label}</Badge>
                    <span className="text-right">
                      <span className="block type-label tabular-nums text-ink">{a.d7.cost !== null ? rs(a.d7.cost) : "No leads"}</span>
                      {a.d7.cost !== null ? <span className="block type-caption text-ink-muted">a lead</span> : null}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="type-small text-ink-muted">Nothing is losing money this week.</p>
          )}
        </Section>
      </div>

    </div>
  );
}
