import { PageHeader } from "@retexia/ui/admin";
import type { ReactNode } from "react";
import { ScaleNav } from "@/components/feeder/scale/nav";
import { ScaleStatusBar } from "@/components/feeder/scale/status-bar";
import { feederDb } from "@/lib/feeder/db";
import { getScaleState, requireScalePage } from "@/lib/feeder/scale/data";

/** feeder.retexia.com/scale: keeps the cost per result under the seller's target and grows what works. */
export default async function ScaleLayout({ children }: { children: ReactNode }) {
  const { user } = await requireScalePage("/scale");
  const [state, { count }] = await Promise.all([
    getScaleState(user.id),
    feederDb().from("scale_actions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "suggested"),
  ]);
  const problems = [state.problem, ...state.watched.map((a) => (a.sync_problem ? `${a.name ?? a.id}: ${a.sync_problem}` : null))].filter(Boolean);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Scale"
        description="More results for less money: Scale reads your Facebook and Instagram ads every hour, raises the budget of what works, cuts what doesn't, copies your winners and shows the best hours to advertise."
      />
      <ScaleStatusBar
        status={{
          enabled: state.enabled,
          mode: state.settings.mode,
          target: state.settings.target,
          last_run_at: state.last_run_at,
          problem: [...new Set(problems)].join(" · ") || null,
          available: state.available.length,
          watched: state.watched.map((a) => ({ id: a.id, name: a.name, currency: a.currency, last_sync_at: a.last_sync_at, sync_problem: a.sync_problem })),
        }}
      />
      <ScaleNav open={count ?? 0} />
      {children}
    </div>
  );
}
