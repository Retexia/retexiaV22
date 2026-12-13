"use server";

import type { Json, TablesUpdate } from "@retexia/supabase";
import { createServerClient } from "@retexia/supabase/server";
import { z } from "zod";
import { buildAnswers, parseForm, sanitizeValues, validateForm } from "@retexia/forms";
import { validationMessages } from "@retexia/forms";
import { isFreePackage } from "@/lib/content";
import { getT } from "@/lib/strings.server";

export type SubmitOrderResult =
  | { ok: true; ref: string }
  | { ok: false; message: string; errors?: Record<string, string>; step?: number };

const inputSchema = z.object({
  pageSlug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  packageSlug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  cycle: z.enum(["monthly", "yearly"]),
  values: z.record(z.string(), z.unknown()),
  /** The "I agree to the Terms of Service and Refund & Cancellation Policy" box. */
  agreed: z.literal(true),
  /** How a paid order will be paid; ignored for free trials. */
  method: z.enum(["bank_transfer", "card"]).nullish(),
});

const PROFILE_FIELDS = {
  "profile.full_name": "full_name",
  "profile.phone": "phone",
  "profile.whatsapp": "whatsapp",
  "profile.business_name": "business_name",
} as const;

/**
 * Places an order from the checkout. Everything is re-checked here
 * against the database: the form definition, the package and the product.
 * Price, status and reference are set by the database trigger, never by us.
 */
export async function submitOrder(input: z.input<typeof inputSchema>): Promise<SubmitOrderResult> {
  const t = await getT();
  const generic = t("form.error.generic", "Something went wrong. Please try again, or message us on WhatsApp.");
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: generic };
  const { pageSlug, packageSlug, cycle, values, method } = parsed.data;

  const supabase = await createServerClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) return { ok: false, message: t("onboarding.error.signed_out", "Your session has ended. Please sign in again.") };

  const { data: product } = await supabase
    .from("products")
    .select("id, status, onboarding_form_id")
    .eq("page_slug", pageSlug)
    .eq("status", "live")
    .maybeSingle();
  if (!product?.onboarding_form_id) return { ok: false, message: t("onboarding.error.unavailable", "This product cannot be ordered right now.") };

  const { data: pkg } = await supabase
    .from("packages")
    .select("id, price_monthly, price_yearly, setup_fee, is_active")
    .eq("product_id", product.id)
    .eq("slug", packageSlug)
    .maybeSingle();
  // Free packages (Feeder → Autopublish) open in the panel; there is nothing to order.
  if (!pkg?.is_active || isFreePackage(pkg)) return { ok: false, message: t("onboarding.error.package", "That package is not available. Please choose another.") };
  if (cycle === "yearly" && pkg.price_yearly === null) {
    return { ok: false, message: t("onboarding.error.cycle", "Yearly billing is not available for this package.") };
  }

  const { data: rawForm } = await supabase
    .from("forms")
    .select("*, steps:form_steps(*, fields:form_fields(*))")
    .eq("id", product.onboarding_form_id)
    .maybeSingle();
  if (!rawForm) return { ok: false, message: generic };
  const form = parseForm(rawForm);

  const result = validateForm(form, sanitizeValues(form, values), validationMessages(t));
  if (!result.ok) {
    return {
      ok: false,
      message: t("form.error.fix_fields", "Please check the highlighted fields"),
      errors: result.errors,
      step: result.firstInvalidStep,
    };
  }
  const answers = [
    ...buildAnswers(form, result.values, { yes: t("common.yes", "Yes"), no: t("common.no", "No") }),
    // Kept with the order: what the customer agreed to.
    {
      key: "agree_terms",
      step: t("checkout.agreement", "Agreement"),
      label: t("checkout.agreement_label", "Terms of Service and Refund & Cancellation Policy"),
      value: true,
      display_value: t("checkout.agreed", "Agreed"),
    },
  ];

  // Double-submit protection: an identical order in the last 60 seconds wins.
  const since = new Date(Date.now() - 60_000).toISOString();
  const { data: recent } = await supabase
    .from("orders")
    .select("ref, answers")
    .eq("user_id", user.id)
    .eq("product_id", product.id)
    .eq("package_id", pkg.id)
    .eq("billing_cycle", cycle)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(5);
  const duplicate = recent?.find((o) => JSON.stringify(o.answers) === JSON.stringify(answers));
  if (duplicate?.ref) return { ok: true, ref: duplicate.ref };

  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      product_id: product.id,
      package_id: pkg.id,
      billing_cycle: cycle,
      answers: answers as unknown as Json,
      form_id: form.id,
    })
    .select("id, ref, status")
    .single();
  if (error || !order?.ref) {
    console.error("[orders] insert failed:", error?.message);
    return { ok: false, message: generic };
  }

  // The way to pay picked at checkout (it can be changed on the order's page until it is paid).
  if (method && order.status === "awaiting_payment") {
    const { error: methodError } = await supabase.rpc("customer_set_payment_method", { p_order_id: order.id, p_method: method });
    if (methodError) console.error("[orders] payment method not saved:", methodError.message);
  }

  // Fill empty profile fields from the answers (fields with prefill_from).
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, whatsapp, business_name")
    .eq("id", user.id)
    .maybeSingle();
  if (profile) {
    const update: TablesUpdate<"profiles"> = {};
    for (const step of form.steps) {
      for (const field of step.fields) {
        const column = field.prefill_from ? PROFILE_FIELDS[field.prefill_from as keyof typeof PROFILE_FIELDS] : undefined;
        const value = result.values[field.key];
        if (column && typeof value === "string" && value && !profile[column] && !(column in update)) {
          update[column] = value;
        }
      }
    }
    if (Object.keys(update).length) await supabase.from("profiles").update(update).eq("id", user.id);
  }

  return { ok: true, ref: order.ref };
}
