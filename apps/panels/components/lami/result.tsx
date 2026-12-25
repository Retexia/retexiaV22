"use client";

import { CalendarDays, Check, Copy, Download, Minimize2, RotateCcw, Sparkles, WandSparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { approvePost, redoPost, unapprovePost } from "@/app/lami/actions";
import { fill, problemText } from "@/lib/lami/text";
import { Say } from "./face";
import { useLang, useText } from "./lang";

type P = {
  id: string; status: string; product: string; productId: string | null; ratio: number; tall: boolean; version: string; has: boolean;
  caption: string; headline: string; sure: boolean; words: string[]; video: string | null; videoSure: boolean; day: string | null;
};

export function Result({ post, failed, redos, children }: { post: P; failed: { kind: string; problem: string } | null; redos: number; children?: ReactNode }) {
  const t = useText();
  const lang = useLang();
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [copied, setCopied] = useState(false);
  const [show, setShow] = useState<"video" | "picture">(post.video ? "video" : "picture");
  const [busy, begin] = useTransition();
  const click = useRef("");
  const sent = useRef(false);

  const act = (work: () => Promise<{ ok: boolean; problem?: string }>, after?: () => void) => {
    if (sent.current) return;
    sent.current = true;
    setProblem("");
    begin(async () => {
      try {
        const r = await work();
        if (!r.ok) {
          setProblem(problemText(t, r.problem));
          click.current = "";
        } else {
          click.current = "";
          after?.();
          router.refresh();
        }
      } catch {
        setProblem(t.common.offline); // unknown result: the same click id is used again, so nothing is made twice
      }
      sent.current = false;
    });
  };
  const redo = (how: "redo" | "simple" | "detailed") => act(() => redoPost({ click: (click.current ||= crypto.randomUUID()), post: post.id, how }));

  const day = post.day ? new Date(`${post.day}T00:00:00Z`) : null;
  const dayText = day ? (lang === "si" ? `${t.month[day.getUTCMonth()]} ${day.getUTCDate()}` : `${t.weekday[(day.getUTCDay() + 6) % 7]} ${day.getUTCDate()} ${t.month[day.getUTCMonth()]}`) : "";
  const approved = post.status === "approved";

  if (!post.has) {
    return (
      <div className="grid max-w-[640px] gap-5">
        {children ?? (
          <>
            <p className="l-you">{fill(t.wait.you, { p: post.product })}</p>
            <Say title={t.result.failed} mood="oops" size={72}>{`${problemText(t, failed?.problem)} ${t.result.free}`}</Say>
            {problem ? <p className="l-problem" role="alert">{problem}</p> : null}
            <button type="button" className="l-main" disabled={busy} onClick={() => redo("redo")}>{t.common.tryAgain}</button>
          </>
        )}
      </div>
    );
  }

  const words = post.words.filter(Boolean);
  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(300px,400px)] md:gap-10">
      <div className="grid gap-3 md:sticky md:top-8 md:order-none">
        <div className="md:hidden"><Talk /></div>
        {post.video ? (
          <div className="l-chips" role="group" aria-label={t.result.video}>
            {(["video", "picture"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={show === k} className="l-chip" style={show === k ? { background: "var(--l-ink)", color: "#fff" } : { background: "#fff" }} onClick={() => setShow(k)}>{t.result[k]}</button>
            ))}
          </div>
        ) : null}
        <div className="l-pic mx-auto w-full" style={{ aspectRatio: post.ratio, maxWidth: `min(100%, calc(86dvh * ${post.ratio}))` }}>
          {show === "video" && post.video ? (
            <video key={post.video} src={`/media/video/${post.id}?v=${post.video}`} poster={`/media/post/${post.id}?w=800&v=${post.version}`} controls playsInline loop preload="metadata" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route
            <img src={`/media/post/${post.id}?w=1400&v=${post.version}`} alt={post.headline || post.product} />
          )}
        </div>
      </div>
      <div className="grid gap-4">
        <div className="max-md:hidden"><Talk /></div>
        {failed ? <p className="l-problem">{failed.kind === "video" ? `${t.result.videoFailed} ${problemText(t, failed.problem)}` : t.result.failedKeep} {t.result.free}</p> : null}
        {!post.sure && !approved ? (
          <div className="rounded-[24px] bg-[#fbebc8] p-5 text-[#5c3c00]">
            <p className="font-semibold">{t.result.notSure}</p>
            {words.length ? <p className="mt-1">{t.result.notSureWords} <strong>{words.join(", ")}</strong></p> : null}
          </div>
        ) : null}
        {post.video && !post.videoSure ? <p className="rounded-[24px] bg-[#fbebc8] p-5 text-[#5c3c00]">{t.result.videoNotSure}</p> : null}
        {problem ? <p className="l-problem" role="alert">{problem}</p> : null}
        {approved ? (
          <div className="l-card grid gap-4">
            <p className="flex items-center gap-3 text-[19px] font-semibold"><span className="grid size-9 flex-none place-items-center rounded-full bg-[var(--l-green)] text-white"><Check size={20} strokeWidth={3} aria-hidden /></span>{fill(t.result.approved, { d: dayText })}</p>
            <p className="l-note !text-[15px]">{t.result.approvedNote}</p>
            <a href={post.video && show === "video" ? `/media/video/${post.id}?download=1` : `/media/post/${post.id}?download=1`} className="l-main" download>
              <Download size={22} aria-hidden />{post.video && show === "video" ? t.result.downloadVideo : t.result.download}
            </a>
            <label className="l-field"><span className="!flex items-center gap-2"><CalendarDays size={20} aria-hidden />{t.result.day}</span>
              <input type="date" className="l-input" value={post.day ?? ""} disabled={busy} onChange={(e) => { const v = e.target.value; if (v) act(() => approvePost(post.id, v)); }} />
            </label>
          </div>
        ) : (
          <button type="button" className="l-main" disabled={busy} onClick={() => act(() => approvePost(post.id))}><Check size={24} strokeWidth={3} aria-hidden />{t.result.approve}</button>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          {approved ? null : (
            <>
              <button type="button" className="l-soft" disabled={busy || redos === 0} onClick={() => redo("redo")}><RotateCcw size={20} aria-hidden />{t.result.redo}</button>
              <a href={`/media/post/${post.id}?download=1`} className="l-soft" download><Download size={20} aria-hidden />{t.result.download}</a>
              <button type="button" className="l-soft" disabled={busy || redos === 0} onClick={() => redo("simple")}><Minimize2 size={20} aria-hidden />{t.result.simple}</button>
              <button type="button" className="l-soft" disabled={busy || redos === 0} onClick={() => redo("detailed")}><Sparkles size={20} aria-hidden />{t.result.detailed}</button>
            </>
          )}
          <Link href={`/posts/${post.id}/move`} className="l-soft col-span-2 !bg-[var(--l-sky)]"><WandSparkles size={20} aria-hidden />{t.result.move}</Link>
          {post.video && !approved ? <a href={`/media/video/${post.id}?download=1`} className="l-soft col-span-2" download><Download size={20} aria-hidden />{t.result.downloadVideo}</a> : null}
        </div>
        {approved ? null : <p className="l-note text-center">{redos === 0 ? t.problem.limit_redo : fill(t.result.redosLeft, { n: redos })}</p>}
        {post.caption ? (
          <section className="l-card grid gap-3">
            <h2 className="l-h2">{t.result.caption}</h2>
            <p className="break-words whitespace-pre-wrap">{post.caption}</p>
            <button type="button" className="l-soft w-fit" onClick={async () => { try { await navigator.clipboard.writeText(post.caption); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setProblem(t.common.oops); } }}>
              {copied ? <Check size={20} aria-hidden /> : <Copy size={20} aria-hidden />}<span aria-live="polite">{copied ? t.result.copied : t.result.copy}</span>
            </button>
          </section>
        ) : null}
        {approved ? <button type="button" className="l-link mx-auto" disabled={busy} onClick={() => act(() => unapprovePost(post.id))}>{t.result.unapprove}</button> : null}
      </div>
    </div>
  );

  function Talk() {
    return approved ? <Say title={t.result.approvedSay} mood="happy" /> : <Say title={t.result.say} mood="happy">{post.sure ? t.result.saySure : undefined}</Say>;
  }
}
