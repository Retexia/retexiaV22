"use client";

import { Badge, Button, Card, cn, Dialog, Input, Textarea } from "@retexia/ui";
import { Check, Copy, Download, Eye, Pencil, RotateCcw, WandSparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { approvePost, redoPost, saveCaption, unapprovePost } from "@/app/lami/actions";
import { fill, problemText } from "@/lib/lami/text";
import { shortDay, weekday } from "@/lib/lami/words";
import { Face } from "./face";
import { useLang, useT, useText } from "./lang";
import { Field, Modes } from "./panel/bits";
import { Rate } from "./rate";
import type { Vote } from "@/lib/lami/taste";

type P = {
  id: string; status: string; product: string; productId: string | null; ratio: number; tall: boolean; version: string; has: boolean; caption: string; headline: string; sure: boolean; words: string[]; why: string[];
  video: string | null; videoSure: boolean; day: string | null; cost: number; vote: Vote | null;
};
/** What Lami's check saw, in the owner's words. The codes come from the picture workflow. */
const WHY: Record<string, [string, string]> = {
  words: ["These words may be spelled wrong:", "මේ වචන වැරදි වෙන්න පුළුවන්:"], invented: ["There is a sign or a word you didn't give me", "ඔයා දුන්නේ නැති ලකුණක් හරි වචනයක් තියෙනවා"], product: ["The product may look different from your photo", "බඩුව ෆොටෝ එකට වඩා වෙනස් වෙන්න පුළුවන්"],
  covered: ["Some words are covered or cut off", "සමහර වචන වැහිලා හරි කැපිලා"], strange: ["The product is used in a strange way", "බඩුව පාවිච්චි කරන විදිහ අමුතුයි"], look: ["It looks a little artificial", "ටිකක් කෘතිම පාටයි"], weak: ["The idea could be stronger", "අදහස මීට වඩා හොඳ වෙන්න පුළුවන්"], unchecked: ["I couldn't check this one", "මේක චෙක් කරගන්න බැරි වුණා"],
};

export function Result({ post, failed, redos, more, children }: { post: P; failed: { kind: string; problem: string } | null; redos: number; more?: ReactNode; children?: ReactNode }) {
  const tx = useText(), t = useT(), lang = useLang(), i = lang === "si" ? 1 : 0, router = useRouter();
  const [problem, setProblem] = useState(""), [copied, setCopied] = useState(false), [show, setShow] = useState<"video" | "picture">(post.video ? "video" : "picture");
  const [again, setAgain] = useState(false), [how, setHow] = useState<"redo" | "simple" | "detailed">("redo"), [tell, setTell] = useState(""), [caption, setCaption] = useState<string | null>(null);
  const [busy, begin] = useTransition();
  const click = useRef(""), sent = useRef(false);
  const act = (work: () => Promise<{ ok: boolean; problem?: string }>, after?: () => void) => {
    if (sent.current) return;
    sent.current = true;
    setProblem("");
    begin(async () => {
      try {
        const r = await work();
        click.current = "";
        if (!r.ok) setProblem(problemText(tx, r.problem));
        else { after?.(); router.refresh(); }
      } catch { setProblem(tx.common.offline); } // unknown result: the same click id is used again, so nothing is made twice
      sent.current = false;
    });
  };
  const redo = (kind: "redo" | "simple" | "detailed", words = "") => act(() => redoPost({ click: (click.current ||= crypto.randomUUID()), post: post.id, how: kind, tell: words }), () => setAgain(false));
  const copy = async () => { try { await navigator.clipboard.writeText(post.caption); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { toast.error(tx.common.oops); } };
  const approved = post.status === "approved", dayText = post.day ? `${weekday(post.day, lang)} ${shortDay(post.day, lang)}` : "", words = post.words.filter(Boolean);
  const reasons = (post.why.length ? post.why : words.length ? ["words"] : []).filter((w) => WHY[w]);
  const film = show === "video" && Boolean(post.video);

  if (!post.has) {
    return (
      <div className="mx-auto grid max-w-xl justify-items-center gap-5 pt-6 text-center">
        {children ?? <><Face size={96} mood="oops" /><h1 className="type-h1 text-ink">{tx.result.failed}</h1><p className="type-body-lg text-ink-muted">{problemText(tx, failed?.problem)} {tx.result.free}</p>{problem ? <p className="rounded-md bg-danger-soft p-4 type-body text-ink" role="alert">{problem}</p> : null}<Button size="lg" loading={busy} onClick={() => redo("redo")}>{tx.common.tryAgain}</Button></>}
      </div>
    );
  }
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-10">
      <div className="grid gap-3 lg:sticky lg:top-20">
        {post.video ? <Modes label={tx.result.video} value={show} onChange={(v) => setShow(v as "video" | "picture")} options={[{ value: "video", label: tx.result.video }, { value: "picture", label: tx.result.picture }]} /> : null}
        <div className="mx-auto w-full max-w-[min(100%,calc(62dvh*var(--r)))] overflow-hidden rounded-lg bg-surface-sunk shadow-soft lg:max-w-[min(100%,calc(80dvh*var(--r)))]" style={{ aspectRatio: post.ratio, ["--r" as string]: post.ratio }}>
          {film ? <video key={post.video} src={`/media/video/${post.id}?v=${post.video}`} poster={`/media/post/${post.id}?w=800&v=${post.version}`} controls playsInline loop preload="metadata" className="size-full" /> : (
            // eslint-disable-next-line @next/next/no-img-element -- private picture from our own /media route
            <img src={`/media/post/${post.id}?w=1400&v=${post.version}`} alt={post.headline || post.product} className="size-full object-cover" />
          )}
        </div>
        <Rate post={post.id} vote={post.vote} again={approved || redos === 0 ? undefined : () => { setHow("redo"); setTell(""); setAgain(true); }} />
      </div>
      <div className="grid gap-5">
        <header className="flex items-start gap-3"><Face size={48} mood="happy" /><div className="min-w-0"><h1 className="type-h2 text-ink">{approved ? tx.result.approvedSay : tx.result.say}</h1><p className="mt-0.5 type-body text-ink-muted">{approved ? fill(tx.result.approved, { d: dayText }) : post.sure ? tx.result.saySure : post.product}</p></div></header>
        {failed ? <p className="rounded-md bg-danger-soft p-4 type-body text-ink">{failed.kind === "video" ? `${tx.result.videoFailed} ${problemText(tx, failed.problem)}` : tx.result.failedKeep} {tx.result.free}</p> : null}
        {!post.sure && !approved ? (
          <div className="grid gap-2 rounded-md bg-warning-soft p-4 type-body text-ink"><p className="flex items-center gap-2 type-label"><Eye aria-hidden size={18} className="text-warning" />{tx.result.notSure}</p>
            {reasons.length ? <ul className="grid list-disc gap-1 pl-5">{reasons.map((w) => <li key={w}>{WHY[w]![i]}{w === "words" && words.length ? <strong> {words.join(", ")}</strong> : null}</li>)}</ul> : <p>{t("I made this one before I learned to say why. Check the words, the price and the product.", "මේක හැදුවේ හේතුව කියන්න ඉගෙන ගන්න කලින්. වචන, මිල, බඩුව බලන්න.")}</p>}
          </div>
        ) : null}
        {post.video && !post.videoSure ? <p className="rounded-md bg-warning-soft p-4 type-body text-ink">{tx.result.videoNotSure}</p> : null}
        {problem ? <p className="rounded-md bg-danger-soft p-4 type-body text-ink" role="alert">{problem}</p> : null}
        {approved ? (
          <Card className="grid gap-4 !p-5">
            <Badge tone="success" className="justify-self-start"><Check aria-hidden size={13} strokeWidth={3} />{t("Approved", "අනුමතයි")}</Badge><p className="type-body text-ink-muted">{tx.result.approvedNote}</p>
            <Field label={tx.result.day}><Input type="date" value={post.day ?? ""} disabled={busy} onChange={(e) => { const v = e.target.value; if (v) act(() => approvePost(post.id, v)); }} /></Field>
            <button type="button" className="min-h-10 justify-self-start type-label text-ink-muted underline-offset-4 hover:text-ink hover:underline focus-visible:focus-ring" disabled={busy} onClick={() => act(() => unapprovePost(post.id))}>{tx.result.unapprove}</button>
          </Card>
        ) : null}
        <div className="grid grid-cols-2 gap-2.5">
          {approved ? null : <Button variant="secondary" disabled={busy || redos === 0} icon={<RotateCcw aria-hidden size={16} />} onClick={() => setAgain(true)}>{t("Change it", "අලුතෙන් හදන්න")}</Button>}
          <Button variant="secondary" href={film ? `/media/video/${post.id}?download=1` : `/media/post/${post.id}?download=1`} download prefetch={false} icon={<Download aria-hidden size={16} />} className={cn(approved && "col-span-2")}>{film ? tx.result.downloadVideo : tx.result.download}</Button>
          <Button variant="secondary" href={`/posts/${post.id}/move`} icon={<WandSparkles aria-hidden size={16} />} className="col-span-2">{tx.result.move}</Button>
        </div>
        {approved ? null : <p className="type-small text-ink-muted">{redos === 0 ? tx.problem.limit_redo : fill(tx.result.redosLeft, { n: redos })}</p>}
        <Card as="section" className="grid gap-3 !p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="type-h3 text-ink">{tx.result.caption}</h2>{caption === null ? <div className="flex flex-wrap gap-1"><Button size="sm" variant="ghost" icon={<Pencil aria-hidden size={14} />} onClick={() => setCaption(post.caption)}>{t("Edit", "වෙනස් කරන්න")}</Button><Button size="sm" variant="ghost" disabled={!post.caption} icon={copied ? <Check aria-hidden size={14} /> : <Copy aria-hidden size={14} />} onClick={() => void copy()}><span aria-live="polite">{copied ? tx.result.copied : tx.result.copy}</span></Button></div> : null}</div>
          {caption === null ? <p className="type-body break-words whitespace-pre-wrap text-ink">{post.caption || "–"}</p> : <><Textarea aria-label={tx.result.caption} rows={9} maxLength={2200} value={caption} onChange={(e) => setCaption(e.target.value)} /><div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setCaption(null)}>{t("Cancel", "එපා")}</Button><Button size="sm" loading={busy} onClick={() => act(() => saveCaption({ id: post.id, caption }), () => { setCaption(null); toast.success(t("Saved", "සේව් වුණා")); })}>{t("Save", "සේව් කරන්න")}</Button></div></>}
        </Card>
        {post.cost ? <p className="type-small text-ink-muted">{t(`This post really cost Rs ${post.cost.toFixed(2)} to make.`, `මේ පෝස්ට් එක හදන්න ඇත්තටම ගියේ රු. ${post.cost.toFixed(2)}යි.`)}</p> : null}
        {approved ? null : <div className="l-dock"><Button size="lg" loading={busy && !again} icon={<Check aria-hidden size={20} strokeWidth={3} />} className="w-full" onClick={() => act(() => approvePost(post.id), () => toast.success(t("It's in your playlist.", "ප්ලේලිස්ට් එකට දැම්මා.")))}>{tx.result.approve}</Button></div>}
        {more}
      </div>
      {again ? (
        <Dialog open onOpenChange={(o) => { if (!o && !busy) setAgain(false); }} title={t("What should I change?", "මොකක්ද වෙනස් කරන්නේ?")} closeLabel={t("Close", "වහන්න")} footer={<Button loading={busy} icon={<WandSparkles aria-hidden size={16} />} onClick={() => redo(how, tell)}>{t("Make it again", "ආයෙත් හදන්න")}</Button>}>
          <div className="grid gap-4">
            <Field label={t("Tell me in your own words", "ඔයාගේ වචන වලින් කියන්න")}><Textarea rows={3} maxLength={200} value={tell} onChange={(e) => setTell(e.target.value)} placeholder={t("Make the price bigger. Use a red background.", "මිල ලොකු කරන්න. පසුබිම රතු කරන්න.")} /></Field>
            <Modes label={t("Kind of change", "වෙනස් කරන විදිහ")} value={how} onChange={(v) => setHow(v as typeof how)} options={[{ value: "redo", label: t("New idea", "අලුත් අදහසක්") }, { value: "simple", label: tx.result.simple }, { value: "detailed", label: tx.result.detailed }]} />
            {problem ? <p className="rounded-md bg-danger-soft p-3 type-body text-ink" role="alert">{problem}</p> : null}
            <p className="type-small text-ink-muted">{fill(tx.result.redosLeft, { n: redos })}</p>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
