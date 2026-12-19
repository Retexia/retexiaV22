/**
 * Shared sign-in callbacks (www.retexia.com/api/connect/<provider>/callback). Facebook and TikTok
 * send people back to one fixed address; the "state" says which product they started from
 * ("<product>.<random>"), and www hands them straight back to that product, which checks the
 * state against its own cookie and finishes the connection. Only Retexia's own products.
 */
export const CONNECT_PRODUCTS = { feeder: "https://feeder.retexia.com", metaflow: "https://metaflow.retexia.com", lingo: "https://lingo.retexia.com" } as const;
export const CONNECT_PROVIDERS = { facebook: "facebook", tiktok: "tiktok", whatsapp: "whatsapp" } as const;

/** Where to send the browser next, or null when the state is not one of ours. */
export function connectReturn(provider: string, query: URLSearchParams): string | null {
  if (!Object.hasOwn(CONNECT_PROVIDERS, provider)) return null;
  const state = query.get("state") ?? "";
  const m = /^(feeder|metaflow|lingo)\.([A-Za-z0-9_-]{16,128})$/.exec(state);
  if (!m) return null;
  const origin = CONNECT_PRODUCTS[m[1] as keyof typeof CONNECT_PRODUCTS];
  const next = new URL(`/api/connect/${provider}/finish`, origin);
  // Pass on only what the product needs (no other parameters).
  for (const k of ["state", "code", "auth_code", "error", "error_reason", "error_description"]) {
    const v = query.get(k);
    if (v != null) next.searchParams.set(k, v.slice(0, 2000));
  }
  return next.toString();
}
