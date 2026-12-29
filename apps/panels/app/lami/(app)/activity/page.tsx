import { Badge, Card } from "@retexia/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { pageLang, pageT } from "@/lib/lami/lang";
import { requireShop } from "@/lib/lami/session";
import { eventText, when } from "@/lib/lami/words";

export const metadata: Metadata = { title: "Activity and cost" };
type Row = { key: string; at: string; text: string; href?: string; cost?: number; bad?: boolean };

export default async function ActivityPage() {
  const { mine } = await requireShop("/activity");
  const [t, lang, { data: events }, { data: thoughts }, { data: jobs }] = await Promise.all([
    pageT(), pageLang(), mine.from("lami_events").select("id, what, details, at").order("id", { ascending: false }).limit(80),
    mine.from("lami_thoughts").select("id, what, ok, cost_lkr, at").order("id", { ascending: false }).limit(80),
    mine.from("lami_jobs").select("id, post_id, kind, step, cost_lkr, created_at").order("created_at", { ascending: false }).limit(60),
  ]);
  const did: Record<string, string> = { reply: t("Thought about an answer", "උත්තරයක් ගැන හිතුවා"), comment: t("Read a comment", "කමෙන්ට් එකක් කියෙව්වා"), plan: t("Planned your week", "සතිය සැලසුම් කළා"), talk: t("Talked with you", "ඔයා එක්ක කතා කළා") };
  const made: Record<string, string> = { post: t("Made a post", "පෝස්ට් එකක් හැදුවා"), redo: t("Made a post again", "පෝස්ට් එක ආයෙත් හැදුවා"), video: t("Made a video", "වීඩියෝ එකක් හැදුවා") };
  const rows: Row[] = [
    ...((events as { id: number; what: string; details: Record<string, unknown>; at: string }[] | null) ?? []).map((e) => { const x = eventText(e, t); return { key: `e${e.id}`, at: e.at, text: x.text, href: x.href, bad: x.tone === "bad" }; }),
    ...((thoughts as { id: number; what: string; ok: boolean; cost_lkr: number; at: string }[] | null) ?? []).map((x) => ({ key: `t${x.id}`, at: x.at, text: did[x.what] ?? x.what, cost: Number(x.cost_lkr), bad: !x.ok })),
    ...((jobs as { id: string; post_id: string; kind: string; step: string; cost_lkr: number | null; created_at: string }[] | null) ?? []).map((j) => ({ key: j.id, at: j.created_at, text: made[j.kind] ?? j.kind, href: `/posts/${j.post_id}`, cost: Number(j.cost_lkr ?? 0), bad: j.step === "failed" })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 120);
  return (
    <div className="grid gap-5">
      <header className="grid gap-1"><h1 className="type-h1 text-ink">{t("Activity and cost", "කරපු දේවල් සහ වියදම")}</h1><p className="type-body text-ink-muted">{t("Everything Lami did, with the real cost of each step.", "ලාමි කරපු හැම දෙයක්ම, එක එකේ ඇත්ත වියදමත් එක්ක.")}</p></header>
      {rows.length ? (
        <Card padded={false} className="overflow-hidden"><ul>{rows.map((r) => <li key={r.key} className="flex items-center gap-4 border-b border-line px-4 py-3 type-body last:border-0"><span className="w-14 shrink-0 type-small text-ink-muted tabular-nums">{when(r.at, lang)}</span><span className="min-w-0 flex-1 text-ink">{r.href ? <Link href={r.href} className="underline-offset-4 hover:underline focus-visible:focus-ring">{r.text}</Link> : r.text}{r.bad ? <Badge tone="danger" className="ml-2">{t("Didn't work", "හරි ගියේ නෑ")}</Badge> : null}</span><span className="type-small text-ink-muted tabular-nums">{r.cost === undefined ? "" : `Rs ${r.cost.toFixed(2)}`}</span></li>)}</ul></Card>
      ) : <Card className="!p-6"><p className="type-h3 text-ink">{t("Nothing yet.", "තාම මුකුත් නෑ.")}</p></Card>}
    </div>
  );
}
