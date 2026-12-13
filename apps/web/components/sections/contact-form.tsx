"use client";

import { Alert, Button, Field, Input, Textarea } from "@retexia/ui";
import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { sendContactMessage } from "@/app/(site)/actions";
import { useT } from "@/lib/strings-context";

type Values = { name: string; email: string; phone: string; business_name: string; message: string; website: string };

/** Catches typing mistakes. sendContactMessage does the full check. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The homepage has this form too, so its few rules are written here: zod would add 100 KB to the page. */
export function ContactForm({ productId, sourcePath }: { productId: string | null; sourcePath: string }) {
  const t = useT();
  const [sent, setSent] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const required = t("form.error.required", "Please fill this in");
  const form = useForm<Values>({
    defaultValues: { name: "", email: "", phone: "", business_name: "", message: "", website: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFailed(null);
    const result = await sendContactMessage({ ...values, email: values.email.trim(), product_id: productId, source_path: sourcePath });
    if (result.ok) {
      setSent(result.message);
      form.reset();
    } else {
      for (const [key, message] of Object.entries(result.fieldErrors ?? {})) {
        form.setError(key as keyof Values, { message });
      }
      setFailed(result.message);
    }
  });

  if (sent) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg bg-success-soft p-6" role="status">
        <CircleCheck aria-hidden size={28} strokeWidth={1.75} className="text-success" />
        <h3 className="type-h2 text-ink">{t("contact.sent_title", "Message sent")}</h3>
        <p className="max-w-measure type-body text-ink">{sent}</p>
        <Button variant="secondary" size="sm" onClick={() => setSent(null)}>
          {t("contact.send_another", "Send another message")}
        </Button>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="relative flex flex-col gap-6">
      {failed ? <Alert tone="danger">{failed}</Alert> : null}
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label={t("contact.name", "Your name")} required error={errors.name?.message}>
          <Input autoComplete="name" maxLength={200} {...form.register("name", { validate: (v) => v.trim().length > 0 || required })} />
        </Field>
        <Field label={t("contact.email", "Email")} required error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            inputMode="email"
            {...form.register("email", { validate: (v) => EMAIL.test(v.trim()) || t("form.error.email", "Enter a valid email address") })}
          />
        </Field>
        <Field label={t("contact.phone", "Phone")} optionalLabel={t("form.optional", "optional")} error={errors.phone?.message}>
          <Input type="tel" autoComplete="tel" inputMode="tel" maxLength={40} placeholder="+94 77 123 4567" {...form.register("phone")} />
        </Field>
        <Field label={t("contact.business", "Business name")} optionalLabel={t("form.optional", "optional")} error={errors.business_name?.message}>
          <Input autoComplete="organization" maxLength={200} {...form.register("business_name")} />
        </Field>
      </div>
      <Field label={t("contact.message", "How can we help?")} required error={errors.message?.message}>
        <Textarea
          rows={5}
          maxLength={5000}
          {...form.register("message", {
            validate: (v) => v.trim().length >= 5 || t("contact.error.message", "Tell us a little more (at least 5 characters)"),
          })}
        />
      </Field>
      {/* Only automated senders fill this in; people never see it. */}
      <input type="text" tabIndex={-1} aria-hidden autoComplete="off" {...form.register("website")} className="absolute -left-[9999px] h-px w-px opacity-0" />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="type-small text-ink-muted">{t("contact.reply_time", "We reply within one working day.")}</p>
        <Button type="submit" size="lg" loading={isSubmitting}>
          {t("contact.submit", "Send message")}
        </Button>
      </div>
    </form>
  );
}
