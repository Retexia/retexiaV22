import { PageHeader } from "@retexia/ui/admin";
import type { ReactNode } from "react";
import { ChannelSwitch } from "@/components/feeder/scale/channel-switch";
import { ScaleNav } from "@/components/feeder/scale/nav";
import { ScaleStatusBar } from "@/components/feeder/scale/status-bar";
import { feederDb } from "@/lib/feeder/db";
import { getScaleState, requireScalePage } from "@/lib/feeder/scale/data";

/** feeder.retexia.com/scale: keeps the cost per lead under the seller's target and grows what works. */
export default async function ScaleLayout({ children }: { children: ReactNode }) {
  const { user } = await requireScalePage("/scale");
  const [state, { count }] = await Promise.all([
    getScaleState(user.id),
    feederDb().from("scale_actions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "suggested"),
  ]);
  // The same reason for several accounts reads once: "Lakshan01, Lakshan02: Facebook said …".
  const byReason = new Map<string, string[]>();
  for (const a of state.watched) if (a.sync_problem) byReason.set(a.sync_problem, [...(byReason.get(a.sync_problem) ?? []), a.name ?? `act_${a.id}`]);
  const now = new Date().getTime();
  const problems = [...byReason].map(([why, names]) => `${names.join(", ")}: ${why}`);
  // The run's own note (older runs also listed the accounts in it): only when no account has one.
  if (!problems.length && state.problem) problems.push(state.problem);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Scale"
        description="More leads for less money: Scale reads your Facebook and Instagram lead ads every hour, raises the budget of what works, cuts what doesn't, copies your winners and shows the best hours to advertise."
      />
      <ScaleStatusBar
        status={{
          enabled: state.enabled,
          mode: state.settings.mode,
          target: state.settings.target,
          last_run_at: state.last_run_at,
          problem: problems.join(" · ") || null,
          available: state.available.length,
          watched: state.watched.map((a) => ({ id: a.id, name: a.name, currency: a.currency, last_sync_at: a.last_sync_at, sync_problem: a.sync_problem, stale: !a.last_sync_at || now - new Date(a.last_sync_at).getTime() > 2 * 3_600_000 })),
        }}
      />
      <ChannelSwitch />
      <ScaleNav open={count ?? 0} />
      {children}
    </div>
  );
}
