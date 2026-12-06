"use client";

import { useState } from "react";
import type { Cell } from "@/lib/feeder/scale/rules";

/**
 * Weekday × hour: what a result cost at each hour, against the target. Diverging blue (cheaper) ↔ red
 * (dearer) around a gray "about the target"; too little data stays empty. Hover / focus a cell for its numbers.
 */

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
const money = (v: number) => `Rs ${Math.round(v).toLocaleString("en-US")}`;

const STEPS = [
  { max: 0.5, color: "#1757ac", label: "Under half the target" },
  { max: 0.75, color: "#257de0", label: "" },
  { max: 0.9, color: "#84b9f3", label: "" },
  { max: 1.1, color: "var(--scale-mid)", label: "About the target" },
  { max: 1.5, color: "#f49a9a", label: "" },
  { max: 2, color: "#ec4647", label: "" },
  { max: Infinity, color: "#a82c2d", label: "Twice the target or no results" },
];

function colorOf(c: Cell, target: number, minSpend: number) {
  if (c.spend < minSpend && c.results < 2) return null; // too little to say
  const r = c.cost === null ? Infinity : c.cost / target;
  return STEPS.find((s) => r <= s.max)!.color;
}

export function Heatmap({ grid, hours, days, target, weeks }: { grid: Cell[][]; hours: Cell[]; days: Cell[]; target: number; weeks: number }) {
  const [focus, setFocus] = useState<{ title: string; c: Cell } | null>(null);
  // A cell says something once it spent about half a result's worth (per week covered).
  const minCell = target * 0.5 * Math.max(1, weeks / 2);
  const say = (c: Cell) => (c.spend ? `${money(c.spend)} spent, ${c.results} result${c.results === 1 ? "" : "s"}${c.cost !== null ? `, ${money(c.cost)} each` : ""}` : "No spend");
  const box = (key: string, title: string, c: Cell, min: number) => {
    const color = colorOf(c, target, min);
    return (
      <button
        key={key}
        type="button"
        aria-label={`${title}: ${say(c)}`}
        onMouseEnter={() => setFocus({ title, c })}
        onFocus={() => setFocus({ title, c })}
        onMouseLeave={() => setFocus(null)}
        onBlur={() => setFocus(null)}
        className="h-6 min-w-0 rounded-[3px] outline-offset-1 focus-visible:focus-ring"
        style={{ background: color ?? "var(--rx-surface-sunk)" }}
      />
    );
  };
  return (
    <div className="flex flex-col gap-3" style={{ ["--scale-mid" as string]: "var(--rx-line-strong)" }}>
      <p className="min-h-5 type-small text-ink" aria-live="polite">
        {focus ? (
          <>
            <span className="type-label">{focus.title}:</span> {say(focus.c)}
          </>
        ) : (
          <span className="text-ink-muted">Point at a square to see its numbers.</span>
        )}
      </p>
      <div className="overflow-x-auto">
        <div className="grid min-w-[640px] gap-[2px]" style={{ gridTemplateColumns: "44px repeat(24, minmax(0, 1fr)) 8px 44px" }}>
          <span />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} className="text-center type-caption tabular-nums text-ink-muted">{h % 3 === 0 ? String(h).padStart(2, "0") : ""}</span>
          ))}
          <span />
          <span className="text-center type-caption text-ink-muted">All</span>
          {grid.map((row, d) => (
            <div key={d} className="contents">
              <span className="self-center type-caption text-ink-muted">{DAYS[d]}</span>
              {row.map((c, h) => box(`${d}-${h}`, `${LONG[d]} ${hh(h)}–${hh((h + 1) % 24)}`, c, minCell))}
              <span />
              {box(`d${d}`, `${LONG[d]}, all day`, days[d]!, minCell * 6)}
            </div>
          ))}
          <span className="col-span-full h-1" />
          <span className="self-center type-caption text-ink-muted">All</span>
          {hours.map((c, h) => box(`h${h}`, `Every day ${hh(h)}–${hh((h + 1) % 24)}`, c, minCell * 3))}
          <span />
          <span />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 type-caption text-ink-muted" aria-label="Legend">
        <span>Cheaper</span>
        <span className="flex gap-[2px]">
          {STEPS.map((s, i) => (
            <span key={i} className="h-3 w-5 rounded-[2px]" style={{ background: s.color }} />
          ))}
        </span>
        <span>Dearer</span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-5 rounded-[2px] bg-surface-sunk" /> Not enough data
        </span>
        <span>The middle gray is about your {money(target)} target.</span>
      </div>
    </div>
  );
}
