"use client";

import { ImagePlus } from "lucide-react";
import { useState, useTransition } from "react";
import { saveLogo } from "@/app/lami/actions";
import { shrink } from "@/lib/lami/shrink";
import { problemText } from "@/lib/lami/text";
import { useText } from "./lang";

export function LogoForm({ has, version, onColours }: { has: boolean; version: string; onColours?: (c: string[]) => void }) {
  const t = useText();
  const [problem, setProblem] = useState("");
  const [busy, begin] = useTransition();
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-5">
        <span className="grid size-28 flex-none place-items-center overflow-hidden rounded-md bg-[var(--l-mist)] p-3">
          {has ? (
            // eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route
            <img src={`/media/logo/me?w=400&v=${version}`} alt={t.settings.logo} className="max-h-full max-w-full object-contain" />
          ) : (
            <ImagePlus size={36} color="var(--l-blue)" aria-hidden />
          )}
        </span>
        <label className="l-soft cursor-pointer" aria-disabled={busy}>
          <input
            className="l-hide" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return setProblem(t.problem.photo);
              setProblem("");
              begin(async () => {
                try {
                  const data = new FormData();
                  data.set("file", await shrink(f));
                  const r = await saveLogo(data);
                  if (r.ok) onColours?.(r.colours);
                  else setProblem(problemText(t, r.problem));
                } catch {
                  setProblem(t.common.offline);
                }
              });
            }}
          />
          {busy ? t.make.sending : has ? t.setup.logoChange : t.setup.logoPick}
        </label>
      </div>
      {problem ? <p className="l-problem" role="alert">{problem}</p> : null}
    </div>
  );
}
