"use client";

import { Badge, Card } from "@retexia/ui";
import { StatCard } from "@retexia/ui/admin";
import { EyeOff, MessageCircleReply, MessageSquareText, Pin } from "lucide-react";
import { useState } from "react";
import type { LogItem } from "@/lib/feeder/auto-comment/data";
import { ago, ChatBubble } from "./shared";

type Stats = { replied: number; private: number; hidden: number; first: number };
type Filter = "all" | "replied" | "hidden" | "failed";

/** The Comments tab: the last 24 hours, then every comment like a chat (the customer left, the Page right). */
export function CommentsTab({ log, stats }: { log: LogItem[]; stats: Stats }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = log.filter((l) =>
    filter === "all" ? true : filter === "replied" ? l.done.includes("replied") || l.done.includes("private") : filter === "hidden" ? l.done.includes("hidden") : l.status === "failed" || l.status === "partly",
  );
  const first = (n: string | null) => (n ?? "").split(/\s+/)[0] || "Someone";
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Replied" value={stats.replied} hint="last 24 hours" icon={<MessageCircleReply aria-hidden size={18} strokeWidth={1.5} />} />
        <StatCard label="Private messages" value={stats.private} hint="last 24 hours" icon={<MessageSquareText aria-hidden size={18} strokeWidth={1.5} />} />
        <StatCard label="Hidden" value={stats.hidden} hint="last 24 hours" icon={<EyeOff aria-hidden size={18} strokeWidth={1.5} />} />
        <StatCard label="First comments" value={stats.first} hint="last 24 hours" icon={<Pin aria-hidden size={18} strokeWidth={1.5} />} />
      </div>

      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="type-h3 text-ink">Comments</h2>
            <p className="type-small text-ink-muted">Every comment Auto comment handled, newest first, with what the Page said.</p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Show">
            {(["all", "replied", "hidden", "failed"] as const).map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={`rounded-full border px-3 py-1 type-small focus-visible:focus-ring ${filter === f ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-muted hover:text-ink"}`}
              >
                {f === "all" ? "All" : f === "replied" ? "Answered" : f === "hidden" ? "Hidden" : "Problems"}
              </button>
            ))}
          </div>
        </div>
        {shown.length ? (
          <ul className="flex flex-col gap-3">
            {shown.map((l) => (
              <li key={l.id} className="flex flex-col gap-2 rounded-lg border border-line bg-surface-sunk p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="neutral">{l.post_kind === "ad" ? "Ad" : "Post"}</Badge>
                  {l.ai ? <Badge tone="brand">AI</Badge> : null}
                  {l.done.includes("hidden") ? <Badge tone="warning">Hidden{l.hidden_why ? ` · ${l.hidden_why}` : ""}</Badge> : null}
                  {l.status === "failed" ? <Badge tone="danger">Failed</Badge> : l.status === "partly" ? <Badge tone="warning">Partly done</Badge> : null}
                  <span className="type-small text-ink-muted">{ago(l.created_at)}</span>
                </div>
                {l.kind === "comment" ? (
                  <ChatBubble side="in" tone="customer" label={first(l.author)} text={l.message || <em className="text-ink-muted">(a sticker or photo)</em>} faded={l.done.includes("hidden")} />
                ) : null}
                {l.reply && l.done.some((d) => d === "replied" || d === "first_comment") ? (
                  <ChatBubble side="out" label={l.kind === "first_comment" ? "Page · first comment" : "Page · reply under the comment"} text={l.reply} />
                ) : null}
                {l.private_text && l.done.includes("private") ? <ChatBubble side="out" tone="private" label="Page · private message (Messenger)" text={l.private_text} /> : null}
                {l.error ? <p className="type-small text-danger">{l.error}</p> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="type-small text-ink-muted">{log.length ? "Nothing here." : "Nothing yet. Switch Auto comment on, then comment on one of your ads to see it work."}</p>
        )}
      </Card>
    </div>
  );
}
