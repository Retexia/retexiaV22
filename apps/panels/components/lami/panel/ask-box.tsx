"use client";

import { ArrowUp, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { talk } from "@/app/lami/manager-actions";
import { useT } from "../lang";
import { useAct } from "./bits";

/** "Tell Lami anything": the answer waits on the Ask page. */
export function AskBox({ quick }: { quick: string[] }) {
  const t = useT();
  const router = useRouter();
  const { act, busy } = useAct();
  const [text, setText] = useState("");
  const send = async (said: string) => {
    if (!said.trim()) return;
    router.prefetch("/ask");
    await act("talk", () => talk(said));
    router.push("/ask");
  };
  return (
    <div className="grid gap-3">
      <form className="l-ask" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        <input value={text} maxLength={1500} disabled={Boolean(busy)} onChange={(e) => setText(e.target.value)} aria-label={t("Tell Lami anything", "ලාමිට ඕන දෙයක් කියන්න")} placeholder={busy ? t("Lami is thinking…", "ලාමි හිතනවා…") : t("Tell Lami anything…", "ලාමිට ඕන දෙයක් කියන්න…")} />
        <button disabled={Boolean(busy)} aria-label={t("Send", "යවන්න")}>{busy ? <LoaderCircle size={20} className="animate-spin" aria-hidden /> : <ArrowUp size={20} strokeWidth={2.4} aria-hidden />}</button>
      </form>
      <div className="flex flex-wrap gap-2">{quick.map((q) => <button key={q} type="button" className="l-quick" disabled={Boolean(busy)} onClick={() => void send(q)}>{q}</button>)}</div>
    </div>
  );
}
