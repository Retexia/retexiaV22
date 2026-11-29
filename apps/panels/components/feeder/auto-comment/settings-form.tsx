"use client";

import { Field, Switch, Textarea } from "@retexia/ui";
import { useState } from "react";
import { saveCommentSettings } from "@/app/feeder/(app)/auto-comment/actions";
import { LIMITS, type CommentSettings } from "@/lib/feeder/auto-comment/rules";
import { SaveBar } from "./save-bar";
import { Section, useAct } from "./shared";

/** "How it replies": the AI's instructions, what it does, what is always hidden, and the first comment. */
export function SettingsForm({ initial }: { initial: CommentSettings }) {
  const { pending, go } = useAct();
  const [s, setS] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof CommentSettings>(k: K, v: CommentSettings[K]) => setS((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);
  const save = async () => {
    const r = await go(() => saveCommentSettings({ ...s, rules: s.rules.map((x) => ({ words: x.words, reply: x.reply, private: x.private ?? "" })) }));
    setErrors(!r.ok && "fieldErrors" in r && r.fieldErrors ? r.fieldErrors : {});
  };

  return (
    <div className="flex flex-col gap-6">
      <Section
        title="What it does"
        description="With AI on, it reads every comment with your products (price, what it's for, how to use, from Lingo Feeder's product details) and your business details, answers in the customer's language (Sinhala first), and sends them to Lingo on WhatsApp to order."
        aside={<Switch checked={s.ai_on} onCheckedChange={(v) => set("ai_on", v)} label="Use AI" />}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-line p-3">
            <Switch checked={s.reply_on} onCheckedChange={(v) => set("reply_on", v)} label="Reply under comments" />
          </div>
          <div className="rounded-md border border-line p-3">
            <Switch checked={s.private_on} onCheckedChange={(v) => set("private_on", v)} label="Private message" />
          </div>
          <div className="rounded-md border border-line p-3">
            <Switch checked={s.hide_on} onCheckedChange={(v) => set("hide_on", v)} label="Hide comments" />
          </div>
        </div>
      </Section>

      <Section title="How to reply" description="In your own words, in English, Sinhala or Singlish: the tone, what to say in public, what to put in the private message, anything it should always or never say.">
        <Field label="Instructions" optionalLabel="" error={errors.reply_style}>
          <Textarea rows={6} maxLength={LIMITS.instructions} value={s.reply_style} disabled={!s.ai_on} onChange={(e) => set("reply_style", e.target.value)} />
        </Field>
        {!s.ai_on ? <p className="type-small text-ink-muted">AI is off: the Backup replies tab answers instead.</p> : null}
      </Section>

      <Section title="What to hide" description="Which comments should disappear. Real questions and complaints are answered, not hidden. Hidden comments stay visible to the person who wrote them and their friends, so nobody notices.">
        <Field label="Instructions" optionalLabel="" error={errors.hide_rules}>
          <Textarea rows={6} maxLength={LIMITS.instructions} value={s.hide_rules} disabled={!s.ai_on || !s.hide_on} onChange={(e) => set("hide_rules", e.target.value)} />
        </Field>
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <p className="type-label text-ink">Always hide, with or without AI</p>
          <div className="flex flex-wrap gap-6">
            <Switch checked={s.hide_phones} disabled={!s.hide_on} onCheckedChange={(v) => set("hide_phones", v)} label="Phone numbers" />
            <Switch checked={s.hide_links} disabled={!s.hide_on} onCheckedChange={(v) => set("hide_links", v)} label="Links" />
          </div>
          <p className="type-small text-ink-muted">A customer who left their number still gets the private message.</p>
        </div>
      </Section>

      <Section
        title="First comment"
        description="The Page's own comment on every new ad or post, right after it goes live (for example how to order). Only ads and posts made after you switch Auto comment on."
        aside={<Switch checked={s.first_on} onCheckedChange={(v) => set("first_on", v)} label="Post it" />}
      >
        <Field label="Comment" optionalLabel="" error={errors.first_text}>
          <Textarea rows={2} maxLength={LIMITS.text} value={s.first_text} disabled={!s.first_on} onChange={(e) => set("first_text", e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-6">
          <Switch checked={s.first_on_ads} disabled={!s.first_on} onCheckedChange={(v) => set("first_on_ads", v)} label="On ads" />
          <Switch checked={s.first_on_posts} disabled={!s.first_on} onCheckedChange={(v) => set("first_on_posts", v)} label="On Page posts" />
        </div>
        {errors.first_on_ads ? <p className="type-small text-danger">{errors.first_on_ads}</p> : null}
      </Section>

      <SaveBar dirty={dirty} pending={pending} onSave={save} onReset={() => setS(initial)} />
    </div>
  );
}
