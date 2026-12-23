"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TrendDay } from "@/lib/feeder/scale/view";

type View = "cost" | "results" | "spend";
const VIEWS: { id: View; label: string }[] = [
  { id: "cost", label: "Cost per lead" },
  { id: "results", label: "Leads" },
  { id: "spend", label: "Spend" },
];

const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const money = (v: number) => `Rs ${Math.round(v).toLocaleString("en-US")}`;
const tick = (v: number) => (v >= 10_000 ? `${Math.round(v / 1000)}K` : Math.round(v).toLocaleString("en-US"));
const AXIS = { stroke: "var(--rx-ink-muted)", fontSize: 12, tickLine: false, axisLine: false } as const;

function Tip({ active, payload, target }: { active?: boolean; payload?: { payload: TrendDay }[]; target: number }) {
  const d = active ? payload?.[0]?.payload : undefined;
  if (!d) return null;
  return (
    <div className="rounded-md border border-line bg-surface-raised px-3 py-2 type-caption text-ink shadow-soft">
      <p className="type-label">{dayLabel(d.day)}</p>
      <p>{money(d.spend)} spent · {d.results} lead{d.results === 1 ? "" : "s"}</p>
      <p className="text-ink-muted">{d.cost === null ? (d.spend ? "No leads" : "No spend") : `${money(d.cost)} a lead (target ${money(target)})`}</p>
    </div>
  );
}

/** The last 30 days: one measure at a time (cost per lead with the target line, leads, or spend). */
export function TrendChart({ days, target }: { days: TrendDay[]; target: number }) {
  const [view, setView] = useState<View>("cost");
  if (!days.some((d) => d.spend > 0)) return <p className="flex h-56 items-center justify-center type-body text-ink-muted">No spend in the last 30 days yet. Press Sync now after your ads run.</p>;
  const common = { data: days, margin: { top: 8, right: 8, bottom: 0, left: -8 } };
  const x = <XAxis dataKey="day" tickFormatter={dayLabel} minTickGap={28} {...AXIS} />;
  const tip = <Tooltip content={<Tip target={target} />} cursor={{ fill: "var(--rx-surface-sunk)", stroke: "var(--rx-line-strong)" }} />;
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="What the chart shows" className="flex w-fit gap-1 rounded-full border border-line bg-surface-sunk p-1">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={view === v.id}
            onClick={() => setView(v.id)}
            className={`rounded-full px-3 py-1 type-caption transition-hover focus-visible:focus-ring ${view === v.id ? "bg-surface-raised text-ink shadow-soft" : "text-ink-muted hover:text-ink"}`}
          >
            {v.label}
          </button>
        ))}
      </div>
      <div className="h-56" role="img" aria-label={`${VIEWS.find((v) => v.id === view)!.label} per day, last ${days.length} days`}>
        <ResponsiveContainer>
          {view === "cost" ? (
            <LineChart {...common}>
              <CartesianGrid vertical={false} stroke="var(--rx-line)" />
              {x}
              <YAxis tickFormatter={tick} width={48} {...AXIS} domain={[0, (max: number) => Math.max(max, target * 1.3)]} />
              {tip}
              <ReferenceLine y={target} stroke="var(--rx-ink-muted)" strokeDasharray="0" label={{ value: `Target ${money(target)}`, position: "insideTopRight", fill: "var(--rx-ink-muted)", fontSize: 12 }} />
              {/* Straight lines (a curve dips below what really happened) and a dot on every day, so a lone day shows. */}
              <Line type="linear" dataKey="cost" stroke="var(--rx-brand)" strokeWidth={2} dot={{ r: 3, fill: "var(--rx-brand)", stroke: "var(--rx-surface-raised)", strokeWidth: 1 }} activeDot={{ r: 5, stroke: "var(--rx-surface-raised)", strokeWidth: 2 }} connectNulls={false} />
            </LineChart>
          ) : (
            <BarChart {...common}>
              <CartesianGrid vertical={false} stroke="var(--rx-line)" />
              {x}
              <YAxis tickFormatter={tick} width={48} allowDecimals={false} {...AXIS} />
              {tip}
              <Bar dataKey={view} fill="var(--rx-brand)" radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
