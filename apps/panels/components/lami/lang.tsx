"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Lang } from "@/lib/lami/options";
import { text } from "@/lib/lami/text";

const LangContext = createContext<Lang>("en");

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}
export function useText() {
  const lang = useContext(LangContext);
  return useMemo(() => text(lang), [lang]);
}
export const useLang = () => useContext(LangContext);
