import { Badge, Button, EmptyState } from "@retexia/ui";
import { StatCard } from "@retexia/ui/admin";
import { Clock } from "lucide-react";
import { Section } from "@/components/feeder/auto-comment/shared";
import { Heatmap } from "@/components/feeder/scale/heatmap";
import { hh, pct, rs } from "@/components/feeder/scale/labels";
import { getScaleState, loadHours, loadSegments, requireScalePage } from "@/lib/feeder/scale/data";
import { bestTimes, DAY_NAMES, segments, type Segment } from "@/lib/feeder/scale/rules";

export const metadata = { title: "Scale best times" };

const SEG_TONE: Record<Segment["verdict"], { label: string; tone: "success" | "neutral" | "warning" | "danger" }> = {
  best: { label: "Best", tone: "success" },
  good: { label: "Good", tone: "neutral" },
  costly: { label: "Costly", tone: "warning" },
  waste: { label: "Wasting money", tone: "danger" },
  small: { label: "Too little data", tone: "neutral" },
};

/** When results are cheapest (hours, weekdays) and who / where they come from (age and gender, region, placement). */
export default async function ScaleTimes() {
  const { user } = await requireScalePage("/scale/times");
  const state = await getScaleState(user.id);
  const s = state.settings;
  const ids = state.watched.map((a) => a.id);
  const [hours, segs] = await Promise.all([loadHours(user.id, ids), loadSegments(user.id, ids)]);
  const cur = new Map(state.watched.map((a) => [a.id, a.currency]));
  const currencyOf = (id: string) => cur.get(id) ?? "LKR";
  const t = bestTimes(hours, s, currencyOf);

  if (!hours.length) {
    return (
      <Section title="Best times">
        <EmptyState icon={<Clock aria-hidden size={28} strokeWidth={1.5} />} title="No hour-by-hour numbers yet">
          Scale reads the last 28 days hour by hour once a day (after 3:00). Press Sync now, or look again tomorrow.
        </EmptyState>
      </Section>
    );
  }

  const quietOn = s.quiet.on;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Cheapest 6 hours" value={t.best ? `${hh(t.best.from)}–${hh(t.best.to)}` : "–"} hint={t.best ? `${rs(t.best.cost)} a result · ${pct(t.best.share, 0)} of your results` : "Needs 10+ results"} tone={t.best ? "success" : "neutral"} />
        <StatCard label="Dearest hours" value={t.quiet ? `${hh(t.quiet.from)}–${hh(t.quiet.to)}` : "None"} hint={t.quiet ? `${pct(t.quiet.spendShare, 0)} of spend for ${pct(t.quiet.resultShare, 0)} of results` : "No stretch costs 1.5× your target"} tone={t.quiet ? "warning" : "success"} />
        <StatCard label="Best day" value={t.bestDay !== null ? DAY_NAMES[t.bestDay]! : "–"} hint={t.bestDay !== null ? `${rs(t.days[t.bestDay]!.cost)} a result` : "Needs more results"} />
        <StatCard label="Dearest day" value={t.worstDay !== null ? DAY_NAMES[t.worstDay]! : "–"} hint={t.worstDay !== null ? `${rs(t.days[t.worstDay]!.cost)} a result` : "Needs more results"} />
      </div>

      {t.quiet && !quietOn ? (
        <Section
          title={`Pause ${hh(t.quiet.from)}–${hh(t.quiet.to)}?`}
          description={`These hours took ${pct(t.quiet.spendShare, 0)} of your spend (about ${rs(t.quiet.weekly)} a week) but brought only ${pct(t.quiet.resultShare, 0)} of your results. Quiet hours pause your ad sets then and switch them back on after.`}
          aside={<Button size="sm" href="/scale/settings">Set quiet hours</Button>}
        >
          <p className="type-small text-ink-muted">Leads that come in at night often wait until morning anyway. Try it for a week and compare the cost per result here.</p>
        </Section>
      ) : null}

      <Section title="Cost of a result, by weekday and hour" description={`Last ${t.daysCovered} days, in your ad account's time zone. Blue is cheaper than your ${rs(s.target)} target, red is dearer.`}>
        <Heatmap grid={t.grid} hours={t.hours} days={t.days} target={s.target} weeks={t.daysCovered / 7} />
      </Section>

      <div className="grid gap-6 xl:grid-cols-3">
        <SegmentTable title="Who" description="Age and gender, last 14 days." rows={segments(segs, "age_gender", s, currencyOf)} />
        <SegmentTable title="Where they live" description="Region, last 14 days." rows={segments(segs, "region", s, currencyOf)} />
        <SegmentTable title="Where they saw it" description="Placement, last 14 days." rows={segments(segs, "placement", s, currencyOf)} />
      </div>
      <p className="type-small text-ink-muted">
        To act on these: in Ads Manager, narrow the audience of a losing ad set to the best groups, or make a new ad set for them (Autopublish). Facebook needs broad audiences to learn, so cut only what is clearly wasting money.
      </p>
    </div>
  );
}

function SegmentTable({ title, description, rows }: { title: string; description: string; rows: Segment[] }) {
  return (
    <Section title={title} description={description}>
      {rows.length ? (
        <table className="w-full type-small">
          <thead>
            <tr className="text-left type-caption text-ink-muted">
              <th className="pb-2 font-normal">Group</th>
              <th className="pb-2 text-right font-normal">Spend</th>
              <th className="pb-2 text-right font-normal">Each</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 10).map((r) => (
              <tr key={r.key} className="border-t border-line">
                <td className="py-2 pr-2">
                  <span className="block text-ink">{r.label}</span>
                  <Badge tone={SEG_TONE[r.verdict].tone}>{SEG_TONE[r.verdict].label}</Badge>
                </td>
                <td className="whitespace-nowrap py-2 pl-2 text-right tabular-nums text-ink-muted">{rs(r.spend)}<span className="block type-caption">{pct(r.share, 0)}</span></td>
                <td className="whitespace-nowrap py-2 pl-3 text-right tabular-nums type-label text-ink">{r.cost !== null ? rs(r.cost) : "None"}<span className="block type-caption font-normal text-ink-muted">{r.results} results</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="type-small text-ink-muted">No numbers yet.</p>
      )}
    </Section>
  );
}
