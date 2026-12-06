import { Section } from "@/components/feeder/auto-comment/shared";
import { AdsTable } from "@/components/feeder/scale/ads-table";
import { rs } from "@/components/feeder/scale/labels";
import { getScaleState, lingoOrders, loadScaleData, requireScalePage } from "@/lib/feeder/scale/data";
import { tree } from "@/lib/feeder/scale/view";

export const metadata = { title: "Scale ads" };
export const maxDuration = 120;

/** Campaign → ad set → ad: budget, spend, results, cost, clicks, orders, and buttons. */
export default async function ScaleAds() {
  const { user } = await requireScalePage("/scale/ads");
  const state = await getScaleState(user.id);
  const now = new Date();
  const [data, orders] = await Promise.all([
    loadScaleData(user.id, state.watched.map((a) => a.id), now),
    lingoOrders(user.id, new Date(now.getTime() - 7 * 86_400_000).toISOString()),
  ]);
  const nodes = tree(data, state.settings, now, orders);
  return (
    <Section
      title="Your ads"
      description={`Running now or spent in the last 7 days. "Each" is the cost of one result; your target is ${rs(state.settings.target)}. Changes here go to Facebook straight away and are listed on the Suggestions tab with Undo.`}
    >
      <AdsTable tree={nodes} showOrders={orders.size > 0} />
    </Section>
  );
}
