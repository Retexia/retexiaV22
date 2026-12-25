"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLanguage } from "@/app/lami/actions";
import { useLang, useText } from "./lang";

export function LangSwitch() {
  const lang = useLang();
  const t = useText();
  const router = useRouter();
  const [busy, begin] = useTransition();
  const other = lang === "en" ? "si" : "en";
  return (
    <button
      type="button"
      className="l-link px-2"
      lang={other}
      disabled={busy}
      aria-label={`${t.common.language}: ${other === "si" ? "සිංහල" : "English"}`}
      onClick={() => begin(async () => { await setLanguage(other); router.refresh(); })}
    >
      {other === "si" ? "සිංහල" : "English"}
    </button>
  );
}
