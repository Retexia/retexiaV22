import { Section } from "@/components/feeder/auto-comment/shared";
import { AdsTable } from "@/components/feeder/scale/ads-table";
import { rs } from "@/components/feeder/scale/labels";
import { getScaleState, leadsOnly, lingoOrders, loadHistory, loadProducts, loadScaleData, requireScalePage } from "@/lib/feeder/scale/data";
import { learn, lives, predict, shownPct } from "@/lib/feeder/scale/learn";
import { tree } from "@/lib/feeder/scale/view";

export const metadata = { title: "Scale ads" };
export const maxDuration = 120;

/** Campaign → ad set → ad: budget, spend, results, cost, clicks, orders, and buttons. */
export default async function ScaleAds() {
  const { user } = await requireScalePage("/scale/ads");
  const state = await getScaleState(user.id);
  const now = new Date();
  const ids = state.watched.map((a) => a.id);
  const [data, orders, history, { products, links }] = await Promise.all([
    loadScaleData(user.id, ids, now),
    lingoOrders(user.id, new Date(now.getTime() - 7 * 86_400_000).toISOString()),
    loadHistory(user.id, ids),
    loadProducts(user.id),
  ]);
  const nodes = tree(data, state.settings, now, orders);
  // New ads: what Scale's learning expects of them.
  const all = lives({ accounts: data.accounts, objects: data.objects, days: leadsOnly(history, data), products, links }, state.settings, now);
  const outlook = Object.fromEntries(predict(all, learn(all, state.settings), state.settings).map((x) => [x.ad.id, { label: x.label, p: shownPct(x.p), because: x.because }]));
  return (
    <Section
      title="Your ads"
      description={`Running now or spent in the last 7 days. "Each" is the cost of one result; your target is ${rs(state.settings.target)}. Changes here go to Facebook straight away and are listed on the Suggestions tab with Undo.`}
    >
      <AdsTable tree={nodes} showOrders={orders.size > 0} outlook={outlook} />
    </Section>
  );
}
