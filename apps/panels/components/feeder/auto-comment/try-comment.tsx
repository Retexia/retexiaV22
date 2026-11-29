"use client";

import { Badge, Button, Card, Field, Input, Textarea } from "@retexia/ui";
import { Sparkles } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { tryComment, type TryResult } from "@/app/feeder/(app)/auto-comment/actions";
import type { CommentSettings } from "@/lib/feeder/auto-comment/rules";
import { ChatBubble } from "./shared";

/** "Try it": what Auto comment would do with a comment, with your saved settings. Nothing is sent to Facebook. */
export function TryComment({ settings }: { settings: CommentSettings }) {
  const [text, setText] = useState("Price kiyada? Colombo walata delivery thiyenawada");
  const [name, setName] = useState("Nimal Perera");
  const [post, setPost] = useState("");
  const [trial, setTrial] = useState<(TryResult & { asked: string; by: string }) | null>(null);
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      const r = await tryComment({ text, name, post, settings });
      if (r.ok && r.data) setTrial({ ...r.data, asked: text, by: name });
      else if (!r.ok) toast.error(r.message);
    });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="type-h3 text-ink">A comment to try</h2>
          <p className="type-small text-ink-muted">Uses your saved settings (How it replies). Nothing is sent to Facebook.</p>
        </div>
        <Field label="Comment" optionalLabel="">
          <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={800} />
        </Field>
        <Field label="Commenter's name">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </Field>
        <Field label="The ad's text" hint="Helps it know which product the comment is about.">
          <Textarea rows={3} value={post} onChange={(e) => setPost(e.target.value)} maxLength={600} />
        </Field>
        <Button className="self-start" disabled={pending || !text.trim()} onClick={run}>
          <Sparkles aria-hidden size={16} strokeWidth={1.75} /> {pending ? "Thinking…" : "Try it"}
        </Button>
      </Card>

      <Card className="flex flex-col gap-3 bg-surface-sunk">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="type-h3 text-ink">What would happen</h2>
          {trial ? trial.ai ? <Badge tone="brand">AI</Badge> : <Badge tone="neutral">Backup reply</Badge> : null}
        </div>
        {trial ? (
          <>
            {trial.aiNote ? <p className="type-small text-ink-muted">{trial.aiNote}</p> : null}
            <ChatBubble side="in" tone="customer" label={trial.by.split(/\s+/)[0] || "Customer"} text={trial.asked} faded={Boolean(trial.hide)} />
            {trial.hide ? <p className="type-small text-warning">Hidden ({trial.hide})</p> : null}
            {trial.reply ? <ChatBubble side="out" label="Page · reply under the comment" text={trial.reply} /> : null}
            {trial.private ? <ChatBubble side="out" tone="private" label="Page · private message (Messenger)" text={trial.private} /> : null}
            {!trial.hide && !trial.reply && !trial.private ? <p className="type-small text-ink-muted">Nothing: this comment needs no answer, or replies and private messages are off.</p> : null}
          </>
        ) : (
          <p className="type-small text-ink-muted">Write a comment and press Try it.</p>
        )}
      </Card>
    </div>
  );
}
