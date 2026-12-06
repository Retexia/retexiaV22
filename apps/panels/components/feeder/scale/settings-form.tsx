"use client";

import { Alert, Button, Checkbox, Field, Input, RadioCards, Select, Switch } from "@retexia/ui";
import { useState, type ReactNode } from "react";
import { saveScaleSettings, type ScaleSettingsInput } from "@/app/feeder/(app)/scale/actions";
import { Section, useAct } from "@/components/feeder/auto-comment/shared";
import type { ScaleSettings } from "@/lib/feeder/scale/rules";
import { hh } from "./labels";

type AccountChoice = { id: string; name: string | null; currency: string; problem: string | null; via: "token" | "partner" };

const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: hh(h) }));

/** Everything Scale may do, in plain words. */
export function ScaleSettingsForm({ settings, accounts, watched }: { settings: ScaleSettings; accounts: AccountChoice[]; watched: string[] }) {
  const { pending, go } = useAct();
  const [s, setS] = useState<ScaleSettings>({ ...settings, accounts: settings.accounts.length ? settings.accounts : watched });
  const [money, setMoney] = useState({
    target: String(settings.target),
    max_budget: settings.max_budget === null ? "" : String(settings.max_budget),
    daily_cap: settings.daily_cap === null ? "" : String(settings.daily_cap),
    min_budget: String(settings.min_budget),
    fx: String(settings.fx),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof ScaleSettings>(k: K, v: ScaleSettings[K]) => setS((x) => ({ ...x, [k]: v }));
  const foreign = accounts.some((a) => s.accounts.includes(a.id) && a.currency !== "LKR");

  const save = () => {
    const input: ScaleSettingsInput = {
      ...s,
      target: money.target,
      max_budget: money.max_budget.trim() === "" ? null : money.max_budget,
      daily_cap: money.daily_cap.trim() === "" ? null : money.daily_cap,
      min_budget: money.min_budget,
      fx: money.fx,
    };
    void go(() => saveScaleSettings(input)).then((r) => setErrors(!r.ok && "fieldErrors" in r && r.fieldErrors ? r.fieldErrors : {}));
  };

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Section title="Your goal" description="Scale judges every ad set and ad by what one result (a lead or a WhatsApp chat) costs.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Target cost per result (Rs)" required error={errors.target} hint="Under this is good. Scale grows what beats it and cuts what doesn't.">
            <Input type="number" inputMode="numeric" min={1} value={money.target} onChange={(e) => setMoney({ ...money, target: e.target.value })} />
          </Field>
          {foreign ? (
            <Field label="Rupees for 1 unit of your ad account's currency" required error={errors.fx} hint="Your ad account isn't in LKR. Scale shows everything in rupees with this rate.">
              <Input type="number" inputMode="decimal" min={0.01} step="0.01" value={money.fx} onChange={(e) => setMoney({ ...money, fx: e.target.value })} />
            </Field>
          ) : null}
        </div>
      </Section>

      <Section title="Ad accounts" description="Scale reads and changes only the ad accounts ticked here.">
        {accounts.length ? (
          <div className="flex flex-col gap-3">
            {accounts.map((a) => (
              <Checkbox
                key={a.id}
                checked={s.accounts.includes(a.id)}
                disabled={Boolean(a.problem)}
                onChange={(e) => set("accounts", e.target.checked ? [...s.accounts, a.id] : s.accounts.filter((x) => x !== a.id))}
                label={`${a.name ?? "Ad account"} (act_${a.id})`}
                description={a.problem ?? `${a.currency}${a.via === "partner" ? " · connected through Retexia" : ""}`}
              />
            ))}
            {errors.accounts ? <p className="type-small text-danger">{errors.accounts}</p> : null}
          </div>
        ) : (
          <Alert tone="info" title="No ad accounts yet" action={<Button size="sm" href="/connections#facebook">Open Connections</Button>}>
            Connect your Meta Business portfolio in Connections (a token with ads_read and ads_management), then tick its ad accounts here.
          </Alert>
        )}
      </Section>

      <Section title="Who makes the changes" description="In both modes you see every change, with Undo, on the Suggestions tab.">
        <RadioCards
          name="mode"
          columns={2}
          value={s.mode}
          onChange={(v) => set("mode", v === "auto" ? "auto" : "suggest")}
          options={[
            { value: "suggest", label: "Suggest: I decide", description: "Scale explains each change; you press Apply. Best for the first weeks." },
            { value: "auto", label: "Auto: Scale makes them", description: "Scale applies the changes ticked below by itself, every hour, within your limits." },
          ]}
        />
        {s.mode === "auto" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Checkbox checked={s.auto.budget_up} onChange={(e) => set("auto", { ...s.auto, budget_up: e.target.checked })} label="Raise budgets of winners" />
            <Checkbox checked={s.auto.budget_down} onChange={(e) => set("auto", { ...s.auto, budget_down: e.target.checked })} label="Lower budgets over target" />
            <Checkbox checked={s.auto.pause} onChange={(e) => set("auto", { ...s.auto, pause: e.target.checked })} label="Pause ads and ad sets losing money" />
            <Checkbox checked={s.auto.duplicate} onChange={(e) => set("auto", { ...s.auto, duplicate: e.target.checked })} label="Duplicate winning ads" description="Adds a new ad set with its own budget." />
          </div>
        ) : null}
      </Section>

      <Section title="Budgets" description="Limits Scale never goes past, in Suggest and in Auto mode.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Change by (%)" required error={errors.step} hint="Each raise or cut. 20% keeps Facebook's learning stable.">
            <Input type="number" min={5} max={50} value={s.step} onChange={(e) => set("step", Number(e.target.value))} />
          </Field>
          <Field label="Lowest daily budget (Rs)" required error={errors.min_budget} hint="Cuts stop here.">
            <Input type="number" min={0} value={money.min_budget} onChange={(e) => setMoney({ ...money, min_budget: e.target.value })} />
          </Field>
          <Field label="Highest daily budget per ad set (Rs)" error={errors.max_budget} hint="Empty for no limit. Raises stop here.">
            <Input type="number" min={0} value={money.max_budget} placeholder="No limit" onChange={(e) => setMoney({ ...money, max_budget: e.target.value })} />
          </Field>
          <Field label="All budgets together, a day (Rs)" error={errors.daily_cap} hint="Empty for no limit. Raises never take the total past this.">
            <Input type="number" min={0} value={money.daily_cap} placeholder="No limit" onChange={(e) => setMoney({ ...money, daily_cap: e.target.value })} />
          </Field>
        </div>
      </Section>

      <Section title="What Scale looks for">
        <div className="grid gap-4 sm:grid-cols-2">
          <Toggle on={s.rules.budget_up} set={(v) => set("rules", { ...s.rules, budget_up: v })} label="Winners: raise the budget" description="3 days under target, yesterday too, and enough results." />
          <Toggle on={s.rules.budget_down} set={(v) => set("rules", { ...s.rules, budget_down: v })} label="Over target: lower the budget" description="3 days over target with real spend." />
          <Toggle on={s.rules.pause_adset} set={(v) => set("rules", { ...s.rules, pause_adset: v })} label="Pause ad sets losing money" description="7 days far over target, and still over in the last 3." />
          <Toggle on={s.rules.pause_ad} set={(v) => set("rules", { ...s.rules, pause_ad: v })} label="Pause ads that only spend" description="Never the last ad of an ad set." />
          <Toggle on={s.rules.duplicate} set={(v) => set("rules", { ...s.rules, duplicate: v })} label="Duplicate winning ads" description="5+ results in 7 days at 70% of target or less." />
          <Toggle on={s.rules.fatigue} set={(v) => set("rules", { ...s.rules, fatigue: v })} label="Tired ads" description="Seen too often, fewer clicks, dearer results: time for a new version." />
          <Toggle on={s.rules.learn} set={(v) => set("rules", { ...s.rules, learn: v })} label="Learn from your past ads" description="Pause new ads that start like your past losers, once Scale's learning was right on 7 of 10 of your past ads (Winners tab). Never the last ad of an ad set." />
        </div>
        <details className="group rounded-md border border-line px-4 py-3">
          <summary className="cursor-pointer type-label text-ink">Fine-tune the rules</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field label="Winner at (% of target)" required error={errors.winner}><Input type="number" min={30} max={100} value={s.winner} onChange={(e) => set("winner", Number(e.target.value))} /></Field>
            <Field label="Over target from (%)" required error={errors.loser}><Input type="number" min={100} max={300} value={s.loser} onChange={(e) => set("loser", Number(e.target.value))} /></Field>
            <Field label="Pause from (%)" required error={errors.kill}><Input type="number" min={120} max={500} value={s.kill} onChange={(e) => set("kill", Number(e.target.value))} /></Field>
            <Field label="Results needed (3 days)" required error={errors.min_results}><Input type="number" min={1} max={50} value={s.min_results} onChange={(e) => set("min_results", Number(e.target.value))} /></Field>
            <Field label="Hours between changes" required error={errors.cooldown_h}><Input type="number" min={24} max={168} value={s.cooldown_h} onChange={(e) => set("cooldown_h", Number(e.target.value))} /></Field>
            <Field label="Hours to learn (new ad sets)" required error={errors.learn_h}><Input type="number" min={24} max={168} value={s.learn_h} onChange={(e) => set("learn_h", Number(e.target.value))} /></Field>
          </div>
        </details>
      </Section>

      <Section title="Protection" description="Optional. These pause and switch back on by themselves while Scale is on, in both modes.">
        <Toggle on={s.stop_loss} set={(v) => set("stop_loss", v)} label="Stop-loss for the day" description="After 11:00, an ad set that spent twice the target today with no result (and was over target yesterday) is paused until midnight." />
        <div className="flex flex-col gap-3">
          <Toggle on={s.quiet.on} set={(v) => set("quiet", { ...s.quiet, on: v })} label="Quiet hours" description="Pause during hours that cost too much (see Best times), back on after." />
          {s.quiet.on ? (
            <div className="grid max-w-md grid-cols-2 gap-4">
              <Field label="From" required><Select options={HOURS} value={String(s.quiet.from)} onChange={(e) => set("quiet", { ...s.quiet, from: Number(e.target.value) })} /></Field>
              <Field label="Until" required error={errors["quiet.to"]}><Select options={HOURS} value={String(s.quiet.to)} onChange={(e) => set("quiet", { ...s.quiet, to: Number(e.target.value) })} /></Field>
            </div>
          ) : null}
        </div>
      </Section>

      <div className="sticky bottom-4 flex justify-end">
        <Button type="submit" loading={pending} disabled={pending} className="shadow-lg">
          Save settings
        </Button>
      </div>
    </form>
  );
}

function Toggle({ on, set, label, description }: { on: boolean; set: (v: boolean) => void; label: string; description?: ReactNode }) {
  return <Switch checked={on} onCheckedChange={set} label={label} description={description} />;
}
