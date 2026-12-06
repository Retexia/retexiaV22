import type { Kind } from "@/lib/feeder/scale/rules";

export const KIND: Record<Kind, { label: string; tone: "success" | "warning" | "danger" | "brand" | "neutral" }> = {
  budget_up: { label: "Raise budget", tone: "success" },
  budget_down: { label: "Lower budget", tone: "warning" },
  budget_set: { label: "New budget", tone: "neutral" },
  pause: { label: "Pause", tone: "danger" },
  resume: { label: "Switch on", tone: "success" },
  duplicate: { label: "Duplicate", tone: "brand" },
  fatigue: { label: "Make a new version", tone: "warning" },
};

export const LEVEL = { campaign: "Campaign", adset: "Ad set", ad: "Ad" } as const;

export const STATUS: Record<string, { label: string; tone: "success" | "warning" | "danger" | "brand" | "neutral" }> = {
  suggested: { label: "Suggested", tone: "brand" },
  running: { label: "Running", tone: "brand" },
  done: { label: "Done", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  dismissed: { label: "Dismissed", tone: "neutral" },
  expired: { label: "No longer needed", tone: "neutral" },
  undone: { label: "Undone", tone: "neutral" },
};

export const SOURCE: Record<string, string> = { rule: "Suggested by Scale", auto: "Scale (Auto mode)", seller: "You", undo: "You (undo)" };

/** "Rs 1,234" (or "–"). */
export const rs = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? "–" : `Rs ${Math.round(v).toLocaleString("en-US")}`);
export const pct = (v: number | null | undefined, digits = 1) => (v === null || v === undefined || !Number.isFinite(v) ? "–" : `${(v * 100).toFixed(digits)}%`);
export const n = (v: number) => Math.round(v).toLocaleString("en-US");
export const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
