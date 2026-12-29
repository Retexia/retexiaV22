import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";
import type { Lang } from "./options";
import { getLami } from "./session";
import { text } from "./text";
import { pair } from "./words";

export const LANG_COOKIE = "lami_lang";

/** The shop's language; before there is a shop, the choice kept in a cookie. */
export const pageLang = cache(async (): Promise<Lang> => {
  const { shop } = await getLami();
  if (shop) return shop.ui_language;
  return (await cookies()).get(LANG_COOKIE)?.value === "si" ? "si" : "en";
});

export const pageText = async () => text(await pageLang());
export const pageT = async () => pair(await pageLang());
