import { ScaleSettingsForm } from "@/components/feeder/scale/settings-form";
import { getScaleState, requireScalePage } from "@/lib/feeder/scale/data";

export const metadata = { title: "Scale settings" };

export default async function ScaleSettingsPage() {
  const { user } = await requireScalePage("/scale/settings");
  const state = await getScaleState(user.id);
  return (
    <ScaleSettingsForm
      settings={state.settings}
      accounts={state.available.map((a) => ({ id: a.id, name: a.name, currency: a.currency, problem: a.problem, via: a.via }))}
      watched={state.watched.map((a) => a.id)}
    />
  );
}
