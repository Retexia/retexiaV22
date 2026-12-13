/**
 * UI text from the site_strings table. `t(key, fallback)` returns the value
 * from Supabase, or the fallback written in code when the key is missing.
 * `{name}` placeholders are filled from `vars`.
 *
 * Keep calls on the form t("some.key", "Fallback text") with literal strings:
 * scripts/extract-strings.mjs reads them to build the site_strings seed.
 *
 * Imported from "/translate", not the package itself: the header uses this on
 * every page, and the package brings the form checker (zod) with it.
 */
export { makeT, type Translate } from "@retexia/forms/translate";
