import "server-only";

import type { Database, SupabaseClient, Tables } from "@retexia/supabase";
import type { Answer } from "@retexia/forms";
import { cardAvailable } from "./payhere.server";

/** Every orders column a customer may read (admin_note is not granted). */
const ORDER_COLUMNS =
  "id, ref, status, status_note, billing_cycle, package_name, price_amount, setup_fee, currency, answers, form_version, product_id, package_id, created_at, updated_at, starts_at, renews_at, cancel_at, cancelled_at, paused_at, payment_method, payhere_subscription_id, trial_ends_at, trial_fee";

export type CustomerOrder = Omit<Tables<"orders">, "admin_note" | "user_id" | "form_id" | "customer_note" | "trial_phone_keys" | "trial_reminders"> & {
  answers: Answer[];
};
export type OrderEvent = Tables<"order_events">;

type Client = SupabaseClient<Database>;

function normalise(row: Record<string, unknown>): CustomerOrder {
  const answers = Array.isArray(row.answers) ? (row.answers as Answer[]) : [];
  return { ...(row as unknown as CustomerOrder), answers };
}

export async function getMyOrders(supabase: Client): Promise<CustomerOrder[]> {
  const { data, error } = await supabase.from("orders").select(ORDER_COLUMNS).order("created_at", { ascending: false });
  if (error) console.error("[orders] list failed:", error.message);
  return ((data ?? []) as unknown as Record<string, unknown>[]).map(normalise);
}

export async function getMyOrder(supabase: Client, ref: string) {
  const { data, error } = await supabase.from("orders").select(ORDER_COLUMNS).eq("ref", ref).maybeSingle();
  if (error) console.error("[orders] get failed:", error.message);
  if (!data) return null;
  const order = normalise(data as Record<string, unknown>);
  const { data: events } = await supabase
    .from("order_events")
    .select("*")
    .eq("order_id", order.id)
    .order("created_at", { ascending: true });
  return { order, events: events ?? [] };
}

export type OrderGroup = "active" | "in_progress" | "closed";

/** Filter group for the My products tabs. */
export function orderGroup(status: string, isFinal: boolean): OrderGroup {
  if (isFinal) return "closed";
  if (status === "active") return "active";
  return "in_progress";
}

export type CustomerPayment = Pick<
  Tables<"payments">,
  "id" | "kind" | "amount" | "currency" | "method" | "reference" | "status" | "paid_at" | "receipt_number" | "period_start" | "period_end" | "created_at" | "review_note"
>;

/** The customer's payments for one request (RLS: own confirmed, refunded, pending and rejected). */
export async function getOrderPayments(supabase: Client, orderId: string): Promise<CustomerPayment[]> {
  const { data, error } = await supabase
    .from("payments")
    .select("id, kind, amount, currency, method, reference, status, paid_at, receipt_number, period_start, period_end, created_at, review_note")
    .eq("order_id", orderId)
    .order("created_at", { ascending: false });
  if (error) console.error("[orders] payments failed:", error.message);
  return data ?? [];
}

export type VisibleServiceField = { key: string; label: string; type: string; value: unknown };

/** Setup values the team marked as visible to the customer (never secrets). */
export async function getVisibleServiceFields(supabase: Client, orderId: string): Promise<VisibleServiceField[]> {
  const { data, error } = await supabase.rpc("customer_order_service_fields", { p_order_id: orderId });
  if (error) console.error("[orders] service fields failed:", error.message);
  return Array.isArray(data) ? (data as VisibleServiceField[]) : [];
}

export type PaymentMethod = Pick<Tables<"payment_methods">, "key" | "label" | "description" | "is_default" | "instructions">;

/**
 * How customers can pay right now, read fresh so admin changes show at once.
 * Card needs the website's card switch too (PAYHERE_ENABLED); a method that is
 * off or not ready is never mentioned.
 */
export async function getPaymentMethods(supabase: Client, currency: string): Promise<PaymentMethod[]> {
  const { data, error } = await supabase
    .from("payment_methods")
    .select("key, label, description, is_default, instructions")
    .eq("status", "active")
    .order("sort_order");
  if (error) console.error("[orders] payment methods failed:", error.message);
  return (data ?? []).filter((m) => m.key !== "card" || cardAvailable(currency));
}
