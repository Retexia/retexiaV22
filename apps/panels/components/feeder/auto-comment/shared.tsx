"use client";

import { Card } from "@retexia/ui";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { toast } from "sonner";

export type Result = { ok: true; message?: string } | { ok: false; message: string; fieldErrors?: Record<string, string> };

/** Runs a server action with a toast and a refresh; a failed request shows a message instead of crashing. */
export function useAct() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (fn: () => Promise<Result>) =>
    new Promise<Result>((resolve) =>
      start(async () => {
        let r: Result;
        try {
          r = await fn();
        } catch {
          r = { ok: false, message: "Retexia couldn't finish that. Reload the page (a new version may be out) and try again." };
        }
        if (r.ok) {
          if (r.message) toast.success(r.message);
          router.refresh();
        } else toast.error(r.message);
        resolve(r);
      }),
    );
  return { pending, go };
}

export const ago = (iso: string | null) => {
  if (!iso) return "never";
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

export function Section({ title, description, children, aside }: { title: string; description?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="type-h3 text-ink">{title}</h2>
          {description ? <p className="type-small text-ink-muted">{description}</p> : null}
        </div>
        {aside}
      </div>
      {children}
    </Card>
  );
}

/** One chat bubble: the customer on the left, the Page on the right. */
export function ChatBubble({ side, label, text, tone = "page", faded = false }: { side: "in" | "out"; label: string; text: ReactNode; tone?: "page" | "private" | "customer"; faded?: boolean }) {
  const bg = tone === "customer" ? "border border-line bg-surface-raised" : tone === "private" ? "bg-success-soft" : "bg-brand-soft";
  const labelTone = tone === "customer" ? "text-ink-muted" : tone === "private" ? "text-success" : "text-brand";
  return (
    <div className={`flex max-w-[85%] flex-col gap-0.5 rounded-lg px-3 py-2 ${side === "in" ? "self-start rounded-tl-sm" : "self-end rounded-tr-sm"} ${bg} ${faded ? "opacity-60" : ""}`}>
      <span className={`type-caption ${labelTone}`}>{label}</span>
      <div className="type-body whitespace-pre-wrap break-words text-ink">{text}</div>
    </div>
  );
}
