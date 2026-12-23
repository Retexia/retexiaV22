import { Badge, Button } from "@retexia/ui";
import { StatCard } from "@retexia/ui/admin";
import { Section } from "@/components/feeder/auto-comment/shared";
import { n, rs } from "@/components/feeder/scale/labels";
import { TopTable, type TopRow } from "@/components/feeder/scale/winners";
import { getScaleState, leadsOnly, lingoOrders, loadHistory, loadProducts, loadScaleData, requireScalePage } from "@/lib/feeder/scale/data";
import { advice, learn, lives, MIN_JUDGED, predict, products, shownPct, top, traits, trusted, TRUST, type ProductOutlook } from "@/lib/feeder/scale/learn";

export const metadata = { title: "Scale winners" };
export const maxDuration = 60;

const PERIODS = [7, 30, 90] as const;
const OUTLOOK: Record<ProductOutlook, { label: string; tone: "success" | "brand" | "danger" | "neutral" }> = {
  grow: { label: "Grow it", tone: "success" },
  promising: { label: "Promising", tone: "brand" },
  costly: { label: "Costly", tone: "danger" },
  early: { label: "Too early", tone: "neutral" },
};
const PREDICTION = {
  likely_winner: { label: "Likely winner", tone: "success" },
  either: { label: "Could go either way", tone: "neutral" },
  likely_costly: { label: "Likely costly", tone: "danger" },
} as const;

/** The overall winners of all ad accounts, the products that sell, and what Scale learned from past ads. */
export default async function ScaleWinners({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { user } = await requireScalePage("/scale/winners");
  const { days: raw } = await searchParams;
  const days = PERIODS.find((p) => String(p) === raw) ?? 30;
  const state = await getScaleState(user.id);
  const s = state.settings;
  const ids = state.watched.map((a) => a.id);
  const now = new Date();
  const [data, history, { products: list, links }, orders] = await Promise.all([
    loadScaleData(user.id, ids, now),
    loadHistory(user.id, ids),
    loadProducts(user.id),
    lingoOrders(user.id, new Date(now.getTime() - days * 86_400_000).toISOString()),
  ]);
  const all = lives({ accounts: data.accounts, objects: data.objects, days: leadsOnly(history, data), products: list, links, orders }, s, now, days);
  const best = top(all, s, 10);
  const prods = products(all, s);
  const model = learn(all, s);
  const preds = predict(all, model, s);
  const tr = traits(all, s);
  const tips = advice(prods, tr, s);
  const oldest = history.reduce((m, d) => (d.day < m ? d.day : m), "9999");
  const span = history.length ? Math.round((now.getTime() - new Date(`${oldest}T00:00:00Z`).getTime()) / 86_400_000) : 0;

  const rows: TopRow[] = best.map((a) => ({
    id: a.id, rank: a.rank, name: a.name, account: a.account, product: a.product, thumb: a.thumb, format: a.format, active: a.active, status: a.status,
    results: a.win.results, spend: a.win.spend, cost: a.win.cost, ctr: a.win.ctr, orders: a.orders, under: a.under,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Period">
        {PERIODS.map((p) => (
          <Button key={p} size="sm" variant={p === days ? "primary" : "secondary"} href={`/scale/winners?days=${p}`} aria-current={p === days ? "page" : undefined}>
            Last {p} days
          </Button>
        ))}
      </div>

      <Section
        title="Top 10 winners"
        description={`Every ad account together, last ${days} days. Ranked by cost per result, with ads that brought more results ahead of lucky ones. Your target: ${rs(s.target)}.`}
      >
        {rows.length ? (
          <TopTable rows={rows} showOrders={orders.size > 0} />
        ) : (
          <p className="type-small text-ink-muted">No ad brought 2 or more results in the last {days} days{state.watched.length ? "" : " (choose your ad accounts in Settings and press Sync now)"}.</p>
        )}
      </Section>

      <Section title="Your products" description={`What each product brought in the last ${days} days. "Chance" is how often a new ad for it became a winner (${rs(s.target)} a result or less), from your past ads.`}>
        {prods.length ? (
          <div className="-mx-6 overflow-x-auto px-6">
            <table className="w-full min-w-[720px] border-collapse type-small">
              <thead>
                <tr className="text-left type-caption text-ink-muted">
                  <th className="py-2 pl-2 pr-3 font-normal">Product</th>
                  <th className="px-3 py-2 font-normal">Scale says</th>
                  <th className="px-3 py-2 text-right font-normal">Ads (running)</th>
                  <th className="px-3 py-2 text-right font-normal">Results</th>
                  <th className="px-3 py-2 text-right font-normal">Each</th>
                  <th className="px-3 py-2 text-right font-normal">Chance a new ad wins</th>
                  {orders.size ? <th className="px-3 py-2 text-right font-normal">Orders</th> : null}
                </tr>
              </thead>
              <tbody>
                {prods.map((p) => (
                  <tr key={p.id ?? "other"} className="border-t border-line">
                    <td className="py-2.5 pl-2 pr-3">
                      <span className={p.id === null ? "text-ink-muted" : "type-label text-ink"}>{p.name}</span>
                    </td>
                    <td className="px-3 py-2.5">{p.id !== null ? <Badge tone={OUTLOOK[p.outlook].tone}>{OUTLOOK[p.outlook].label}</Badge> : null}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{n(p.ads)} ({n(p.live)})</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{n(p.win.results)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums"><span className="type-label">{p.win.cost !== null ? rs(p.win.cost) : p.win.spend ? "None" : "–"}</span></td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                      {shownPct(p.chance)}%
                      <span className="block type-caption text-ink-muted">{p.judged ? `${p.winners} of ${p.judged} ads` : "no ad judged yet"}</span>
                    </td>
                    {orders.size ? <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{p.orders ? n(p.orders) : "–"}</td> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="type-small text-ink-muted">No ad spend in the last {days} days.</p>
        )}
        {prods.some((p) => p.id === null) ? (
          <p className="type-caption text-ink-muted">
            &ldquo;Other ads&rdquo;: ads whose campaign, ad set or ad name doesn&apos;t name one of your products. Put the product name in the campaign name (or launch with Autopublish) and Scale counts them under it.
          </p>
        ) : null}
      </Section>

      <Section
        title="What Scale learned"
        description={`From ${n(all.length)} ads over the last ${span || "few"} days. Scale reads up to 90 days back and learns more with every ad you run.`}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Ads judged" value={n(all.filter((a) => a.outcome !== "open").length)} hint={`${n(all.filter((a) => a.outcome === "winner").length)} became winners`} />
          <StatCard
            label="Learning checked on past ads"
            value={model.checked ? `${Math.round((model.right / model.checked) * 100)}% right` : "Still learning"}
            hint={model.checked ? `Right on ${model.right} of ${model.checked}` : `${model.judged} of ${MIN_JUDGED} ads with their first days judged`}
            tone={model.checked ? (trusted(model) ? "success" : "warning") : "neutral"}
          />
          <StatCard label="Scale acts on it" value={trusted(model) && s.rules.learn ? "Yes" : "Not yet"} hint={trusted(model) ? (s.rules.learn ? "Pauses new ads that start like your losers" : "Switched off in Settings") : `Once it's right ${Math.round(TRUST * 100)}% of the time`} />
        </div>
        {tips.length ? (
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 type-body text-ink">
            {tips.map((t, i) => <li key={i}>{t}</li>)}
          </ol>
        ) : null}
        {tr.length ? (
          <div className="flex flex-col gap-2">
            <h3 className="type-label text-ink">What your winners have in common</h3>
            <ul className="flex flex-col divide-y divide-line">
              {tr.map((t) => (
                <li key={t.title} className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0">
                  <span className="type-caption text-ink-muted">{t.title}</span>
                  <span className="type-small text-ink">{t.sentence}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="type-small text-ink-muted">Patterns (video or photo, Sinhala or English, short or long text …) show here once at least 3 judged ads fall on each side.</p>
        )}
      </Section>

      <Section title="New ads: will they win?" description="Running ads still being judged, read from their first 2 days the way your past ads went.">
        {!model.ready ? (
          <p className="type-small text-ink-muted">
            Scale needs {MIN_JUDGED} judged ads whose first days it has seen (3 winners and 3 others at least) before it predicts. It has {model.judged} ({model.winners} winners). It reads older days every hour, so this fills in by itself.
          </p>
        ) : preds.length ? (
          <ul className="flex flex-col divide-y divide-line">
            {preds.map((x) => (
              <li key={x.ad.id} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate type-small text-ink" title={x.ad.name}>{x.ad.name}</span>
                  <span className="type-caption text-ink-muted">
                    {[x.ad.product, x.ad.account].filter(Boolean).join(" · ")}
                    {x.ad.product || x.ad.account ? " · " : ""}
                    {x.because}
                  </span>
                </div>
                <span className="flex shrink-0 items-center gap-2">
                  <Badge tone={PREDICTION[x.label].tone}>{PREDICTION[x.label].label}</Badge>
                  <span className="type-label tabular-nums text-ink">{shownPct(x.p)}%</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="type-small text-ink-muted">No running ad is in its first days right now.</p>
        )}
      </Section>
    </div>
  );
}
