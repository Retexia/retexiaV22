"use client";

import { Button, Field, Input, Textarea } from "@retexia/ui";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { saveCommentSettings } from "@/app/feeder/(app)/auto-comment/actions";
import { LIMITS, type CommentSettings, type Rule } from "@/lib/feeder/auto-comment/rules";
import { SaveBar } from "./save-bar";
import { Section, useAct } from "./shared";

const toWords = (s: string) => s.split(/[,\n]/).map((w) => w.trim()).filter(Boolean);

/** Backup replies: keyword rules, default replies and the private message, used only when the AI is off or can't answer. */
export function BackupForm({ initial }: { initial: CommentSettings }) {
  const { pending, go } = useAct();
  const [s, setS] = useState(initial);
  const [raw, setRaw] = useState(() => initial.rules.map((r) => r.words.join(", ")));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof CommentSettings>(k: K, v: CommentSettings[K]) => setS((x) => ({ ...x, [k]: v }));
  const setRule = (i: number, r: Partial<Rule>) => set("rules", s.rules.map((x, j) => (j === i ? { ...x, ...r } : x)));
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);
  const save = async () => {
    const r = await go(() => saveCommentSettings({ ...s, rules: s.rules.map((x) => ({ words: x.words, reply: x.reply, private: x.private ?? "" })) }));
    setErrors(!r.ok && "fieldErrors" in r && r.fieldErrors ? r.fieldErrors : {});
  };

  return (
    <div className="flex flex-col gap-6">
      <p className="type-body text-ink-muted">
        The AI answers every comment. These replies are only for when the AI is off or can&apos;t answer, so comments never go unanswered. {"{name}"} becomes the commenter&apos;s first name.
      </p>

      <Section title="Keyword rules" description="The first rule whose words are in the comment answers it.">
        <div className="flex flex-col gap-3">
          {s.rules.map((r, i) => (
            <div key={i} className="flex flex-col gap-3 rounded-md border border-line bg-surface-sunk p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="type-label text-ink">Rule {i + 1}</p>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove rule ${i + 1}`}
                  onClick={() => {
                    set("rules", s.rules.filter((_, j) => j !== i));
                    setRaw((x) => x.filter((_, j) => j !== i));
                  }}
                >
                  <Trash2 aria-hidden size={14} strokeWidth={1.75} />
                </Button>
              </div>
              <Field label="When the comment has any of these words" optionalLabel="" hint="Separate with commas. Sinhala, Singlish and English all work.">
                <Input
                  value={raw[i] ?? ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    setRaw((x) => x.map((w, j) => (j === i ? v : w)));
                    setRule(i, { words: toWords(v).slice(0, LIMITS.words) });
                  }}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Reply under the comment" optionalLabel="">
                  <Textarea rows={2} maxLength={LIMITS.text} value={r.reply} onChange={(e) => setRule(i, { reply: e.target.value })} />
                </Field>
                <Field label="Private message" hint="Empty = the one below.">
                  <Textarea rows={2} maxLength={LIMITS.text} value={r.private ?? ""} onChange={(e) => setRule(i, { private: e.target.value })} />
                </Field>
              </div>
            </div>
          ))}
          {s.rules.length < LIMITS.rules ? (
            <Button
              size="sm"
              variant="secondary"
              className="self-start"
              onClick={() => {
                set("rules", [...s.rules, { words: [], reply: "", private: "" }]);
                setRaw((x) => [...x, ""]);
              }}
            >
              <Plus aria-hidden size={14} strokeWidth={1.75} /> Add a rule
            </Button>
          ) : null}
        </div>
      </Section>

      <Section title="Default replies" description="When no rule matches: one of these, a different one each time.">
        <Field label="Replies" optionalLabel="" hint="One per line, up to 5." error={errors.replies}>
          <Textarea rows={3} value={s.replies.join("\n")} onChange={(e) => set("replies", e.target.value.split("\n").slice(0, LIMITS.replies))} />
        </Field>
      </Section>

      <Section title="Private message" description="Facebook lets a Page send one private message (Messenger) to each commenter, within 7 days.">
        <Field label="Message" optionalLabel="" error={errors.private_text}>
          <Textarea rows={3} maxLength={LIMITS.text} value={s.private_text} onChange={(e) => set("private_text", e.target.value)} />
        </Field>
      </Section>

      <SaveBar dirty={dirty} pending={pending} onSave={save} onReset={() => { setS(initial); setRaw(initial.rules.map((r) => r.words.join(", "))); }} />
    </div>
  );
}
