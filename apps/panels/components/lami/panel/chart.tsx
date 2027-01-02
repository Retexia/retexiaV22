"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { shortDay } from "@/lib/lami/words";
import { useLang, useT } from "../lang";

/** Two counts on one axis: what customers wrote and what Lami answered. */
export function Days({ days }: { days: { day: string; messages: number; answers: number }[] }) {
  const t = useT(), lang = useLang(), names: Record<string, string> = { messages: t("Customer messages", "කස්ටමර් මැසේජ්"), answers: t("Lami's answers", "ලාමිගේ උත්තර") };
  return (
    <div className="h-60" role="img" aria-label={t(`Messages and answers for ${days.length} days`, `දවස් ${days.length}ක මැසේජ් සහ උත්තර`)}>
      <ResponsiveContainer>
        <BarChart data={days} margin={{ top: 4, right: 4, bottom: 0, left: -20 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--rx-line)" />
          <XAxis dataKey="day" tickFormatter={(d) => shortDay(String(d), lang)} stroke="var(--rx-ink-muted)" fontSize={12} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis allowDecimals={false} stroke="var(--rx-ink-muted)" fontSize={12} tickLine={false} axisLine={false} width={40} />
          <Tooltip contentStyle={{ background: "var(--rx-surface-raised)", border: "1px solid var(--rx-line)", borderRadius: 12, color: "var(--rx-ink)", fontSize: 13 }} labelFormatter={(d) => shortDay(String(d), lang)} formatter={(v, n) => [v, names[String(n)] ?? n]} cursor={{ fill: "var(--rx-surface-sunk)" }} />
          <Legend wrapperStyle={{ paddingLeft: 20 }} itemSorter={null} verticalAlign="top" align="left" height={30} iconType="circle" iconSize={8} formatter={(n) => <span style={{ color: "var(--rx-ink)", fontSize: 13 }}>{names[String(n)]}</span>} />
          <Bar dataKey="messages" fill="var(--l-chart-1)" radius={[4, 4, 0, 0]} maxBarSize={14} />
          <Bar dataKey="answers" fill="var(--l-chart-2)" radius={[4, 4, 0, 0]} maxBarSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
