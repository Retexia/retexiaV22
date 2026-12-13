import "server-only";

import { COMPANY } from "./company";
import type { SiteSettings } from "./content";
import { payhereEnabled } from "./payhere.server";

/**
 * Text saved in Supabase can use the company's details, so they are written in
 * one place only:
 *
 *   {company} {company_number} {address} {phone} {email} {hours}
 *
 * and can change with the card switch (PAYHERE_ENABLED):
 *
 *   [[card]]shown while card payment is on[[/card]]
 *   [[no-card]]shown while it is off[[/no-card]]
 */
export function fillText(text: string, settings: SiteSettings, card = payhereEnabled()): string {
  const values: Record<string, string> = {
    company: COMPANY.legalName,
    company_number: COMPANY.number,
    address: settings.address ?? "",
    phone: formatPhone(settings.contact_phone),
    email: settings.contact_email ?? "",
    hours: settings.business_hours ?? "",
  };
  return text
    .replace(/\[\[(card|no-card)\]\]([\s\S]*?)\[\[\/\1\]\]/g, (_, when: string, inner: string) => ((when === "card") === card ? inner : ""))
    .replace(/\{([a-z_]+)\}/g, (whole, key: string) => values[key] ?? whole);
}

/** fillText for every string inside a section's content. */
export function fillDeep<T>(value: T, settings: SiteSettings): T {
  if (typeof value === "string") return fillText(value, settings) as T;
  if (Array.isArray(value)) return value.map((v) => fillDeep(v, settings)) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillDeep(v, settings)])) as T;
  return value;
}

/** "+94752738020" → "+94 75 273 8020" (other numbers are shown as saved). */
export function formatPhone(phone: string | null | undefined): string {
  const value = (phone ?? "").trim();
  const m = /^\+?94(\d{2})(\d{3})(\d{4})$/.exec(value.replace(/[\s-]/g, ""));
  return m ? `+94 ${m[1]} ${m[2]} ${m[3]}` : value;
}
