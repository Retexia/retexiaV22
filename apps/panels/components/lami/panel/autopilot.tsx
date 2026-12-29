"use client";

import { Card } from "@retexia/ui";
import { CalendarDays, Inbox, MessageSquareText } from "lucide-react";
import { useState } from "react";
import { saveBrain } from "@/app/lami/manager-actions";
import type { Brain } from "@/lib/lami/brain/types";
import { useT } from "../lang";
import { Modes, useAct } from "./bits";

/** The three switches of the whole tool: how much Lami does by himself. */
export function Autopilot({ replies, comments, autopilot }: Pick<Brain, "replies" | "comments" | "autopilot">) {
  const t = useT();
  const { act, busy } = useAct();
  const [v, setV] = useState({ replies, comments, autopilot } as Record<string, string>);
  const set = (k: string) => async (value: string) => {
    const before = v[k]!;
    setV((x) => ({ ...x, [k]: value }));
    if (!(await act(k, () => saveBrain({ [k]: value }), t("Done. Lami knows.", "හරි. ලාමි දන්නවා.")))) setV((x) => ({ ...x, [k]: before }));
  };
  const three = [{ value: "off", label: t("Off", "ඕෆ්") }, { value: "suggest", label: t("Suggest", "යෝජනා") }, { value: "auto", label: t("By himself", "තනියම") }];
  const say: Record<string, string> = {
    off: t("Lami only watches.", "ලාමි බලාගෙන විතරයි."), suggest: t("Lami writes, you press send.", "ලාමි ලියනවා, ඔයා යවනවා."), auto: t("Lami answers alone. Hard ones come to you.", "ලාමි තනියම උත්තර දෙනවා. අමාරු ඒවා ඔයාට."),
    "plan-off": t("You plan the week.", "සතිය සැලසුම් කරන්නේ ඔයා."), "plan-ask": t("Lami plans, you approve each post.", "ලාමි සැලසුම් කරනවා, ඔයා අනුමත කරනවා."), "plan-auto": t("Lami plans every week alone. This starts when Lami goes live. You still approve each picture.", "ලාමි හැම සතියක්ම තනියම සැලසුම් කරනවා. මේක පටන් ගන්නේ ලාමි live වුණාම. පින්තූර අනුමත කරන්නේ ඔයා."),
  };
  const rows = [
    { k: "replies", Icon: Inbox, name: t("Messages", "මැසේජ්"), options: three, line: say[v.replies!] },
    { k: "comments", Icon: MessageSquareText, name: t("Comments", "කමෙන්ට්"), options: three, line: say[v.comments!] },
    { k: "autopilot", Icon: CalendarDays, name: t("Posts", "පෝස්ට්"), options: [{ value: "off", label: t("Off", "ඕෆ්") }, { value: "ask", label: t("Ask me", "මගෙන් අහන්න") }, { value: "auto", label: t("By himself", "තනියම") }], line: say[`plan-${v.autopilot}`] },
  ];
  return (
    <Card as="section" className="grid content-start gap-5 !p-5">
      <h2 className="type-h3 text-ink">{t("How much should Lami do?", "ලාමි කොච්චර කරන්න ඕනද?")}</h2>
      {rows.map(({ k, Icon, name, options, line }) => (
        <div key={k} className="grid gap-1.5">
          <span className="flex items-center gap-2 type-label text-ink"><Icon aria-hidden size={16} strokeWidth={1.5} className="text-brand" />{name}</span>
          <Modes label={name} value={v[k]!} onChange={set(k)} options={options} disabled={busy === k} />
          <p className="type-small text-ink-muted">{line}</p>
        </div>
      ))}
    </Card>
  );
}
