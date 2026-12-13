import { formatDate as format } from "@retexia/ui";

export { formatPrice } from "@retexia/ui";

/** Dates the way Sri Lanka writes them ("13 Dec 2026"); browsers format en-LK the American way. */
export const formatDate = (value: string | Date | null | undefined, locale = "en-LK", withTime = false) => format(value, locale === "en-LK" ? "en-GB" : locale, withTime);
