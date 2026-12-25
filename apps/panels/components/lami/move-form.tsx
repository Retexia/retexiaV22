"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { makeVideo } from "@/app/lami/actions";
import { ENERGIES, MOTIONS, MUSIC } from "@/lib/lami/options";
import { fill, problemText } from "@/lib/lami/text";
import { Say } from "./face";
import { Chips } from "./fields";
import { useText } from "./lang";

export function MoveForm({ post, name, picture, left }: { post: string; name: string; picture: string; left: number }) {
  const t = useText();
  const router = useRouter();
  const [motion, setMotion] = useState<string>(MOTIONS[0].value);
  const [energy, setEnergy] = useState<string>(ENERGIES[0].value);
  const [music, setMusic] = useState<string>(MUSIC[0].value);
  const [problem, setProblem] = useState("");
  const [busy, begin] = useTransition();
  const click = useRef("");
  const sent = useRef(false);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sent.current) return;
    sent.current = true;
    click.current ||= crypto.randomUUID();
    setProblem("");
    begin(async () => {
      try {
        const r = await makeVideo({ click: click.current, post, motion, energy, music, wish: "" });
        if (r.ok) return router.push(`/posts/${post}`);
        setProblem(problemText(t, r.problem));
        click.current = "";
      } catch {
        setProblem(t.common.offline);
      }
      sent.current = false;
    });
  };

  return (
    <form onSubmit={submit} className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_260px] md:gap-10">
      <div className="grid min-w-0 gap-6">
        <div className="flex items-end gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
          <img src={picture} alt="" className="w-[76px] flex-none rounded-[16px] md:hidden" style={{ aspectRatio: "9 / 16", objectFit: "cover" }} />
          <Say title={t.move.say} size={44}>{t.move.sub}</Say>
        </div>
        <fieldset>
          <legend className="mb-2 font-semibold">{t.move.motion}</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {MOTIONS.map((m) => (
              <label key={m.value} className="l-pick">
                <input className="l-hide" type="radio" name="motion" value={m.value} checked={motion === m.value} onChange={() => setMotion(m.value)} />
                <span className={`l-stage block m-${m.key}`} aria-hidden="true"><i hidden={!["shapes", "splash"].includes(m.key)} /><i hidden={!["shapes", "splash"].includes(m.key)} /><i hidden={!["shapes", "splash"].includes(m.key)} /><b style={{ backgroundImage: `url("${picture.replace("w=800", "w=160")}")` }} /></span>
                <span className="l-tick"><Check size={20} strokeWidth={3} aria-hidden /></span>
                <span className="mt-2 block px-2 leading-snug font-semibold">{t.motion[m.key]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="l-card grid gap-6">
          <Chips name="energy" label={t.move.energy} value={energy} onChange={setEnergy} options={ENERGIES.map((x) => ({ value: x.value as string, label: t.energy[x.key] }))} />
          <Chips name="music" label={t.move.music} value={music} onChange={setMusic} options={MUSIC.map((x) => ({ value: x.value as string, label: t.music[x.key] }))} />
        </div>
        {problem ? <p className="l-problem" role="alert">{problem}</p> : null}
        <div className="l-dock"><button className="l-main" disabled={busy || left === 0}>{busy ? t.make.sending : t.move.button}</button></div>
        <p className="l-note text-center lg:text-start">{left === 0 ? t.problem.limit_video : fill(t.move.left, { n: left })} · {t.move.quality}</p>
        <Link href={`/posts/${post}`} className="l-link max-lg:mx-auto">{t.common.back}</Link>
      </div>
      <div className="l-pic sticky top-8 max-md:hidden" style={{ aspectRatio: "9 / 16" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route */}
        <img src={picture} alt={name} />
      </div>
    </form>
  );
}
