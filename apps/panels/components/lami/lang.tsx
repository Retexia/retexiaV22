"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Lang } from "@/lib/lami/options";
import { text } from "@/lib/lami/text";
import { pair, type T } from "@/lib/lami/words";

const LangContext = createContext<Lang>("en");

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}
export function useText() {
  const lang = useContext(LangContext);
  return useMemo(() => text(lang), [lang]);
}
export const useLang = () => useContext(LangContext);
/** const t = useT(); t("Send", "යවන්න") */
export function useT(): T {
  const lang = useContext(LangContext);
  return useMemo(() => pair(lang), [lang]);
}
