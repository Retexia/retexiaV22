import { Section } from "@/components/feeder/auto-comment/shared";
import { HistoryList, SuggestionList } from "@/components/feeder/scale/suggestions";
import { getScaleState, loadScaleData, requireScalePage } from "@/lib/feeder/scale/data";
import { toItem } from "@/lib/feeder/scale/view";

export const metadata = { title: "Scale suggestions" };
export const maxDuration = 120;

/** Open suggestions (Apply / Dismiss) and the last 14 days of changes (Undo). */
export default async function ScaleSuggestions() {
  const { user } = await requireScalePage("/scale/suggestions");
  const state = await getScaleState(user.id);
  const data = await loadScaleData(user.id, state.watched.map((a) => a.id));
  const item = (a: (typeof data.actions)[number]) => toItem(a, state.settings, state.enabled);
  const open = data.actions.filter((a) => a.status === "suggested").sort((a, b) => b.score - a.score);
  const past = data.actions.filter((a) => a.status !== "suggested" && a.status !== "expired").slice(0, 100);
  return (
    <div className="flex flex-col gap-6">
      <Section
        title="Suggestions"
        description={
          state.settings.mode === "auto" && state.enabled
            ? "Auto mode applies the ones marked by itself at the next check. You can apply any of them now."
            : "Each one says why. Apply it, or dismiss it: Scale suggests it again only if the numbers still say so."
        }
      >
        <SuggestionList items={open.map(item)} />
      </Section>
      <Section title="Changes, last 14 days" description="Made by you or by Scale. Undo puts back what was there before.">
        <HistoryList items={past.map(item)} />
      </Section>
    </div>
  );
}
