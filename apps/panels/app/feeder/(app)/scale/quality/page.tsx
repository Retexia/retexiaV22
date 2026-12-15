import { Alert, Badge } from "@retexia/ui";
import { Section } from "@/components/feeder/auto-comment/shared";
import { n, rs } from "@/components/feeder/scale/labels";
import { DatasetForm, RetryButton, Workbench } from "@/components/feeder/scale/quality";
import { leadPages } from "@/lib/feeder/bulk/facebook";
import { feederDb } from "@/lib/feeder/db";
import { requireScalePage } from "@/lib/feeder/scale/data";
import { datasets, results, type Plan, type ResultRow } from "@/lib/feeder/scale/quality-data";

export const metadata = { title: "Lead quality" };
export const maxDuration = 120;

const th = "px-3 py-2 font-normal";
const td = "px-3 py-2.5";
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short" });
const STATE = { preview: { label: "Preview", tone: "warning" }, approved: { label: "Approved", tone: "success" }, discarded: { label: "Discarded", tone: "neutral" } } as const;

function ResultsTable({ rows, first }: { rows: ResultRow[]; first: string }) {
  if (!rows.length) return <p className="type-small text-ink-muted">No lead statuses yet. Approve an upload to see results here.</p>;
  return (
    <div className="-mx-6 overflow-x-auto px-6">
      <table className="w-full min-w-[720px] border-collapse type-small">
        <thead>
          <tr className="text-left type-caption text-ink-muted">
            <th className={th}>{first}</th>
            <th className={`${th} text-right`}>Leads</th>
            <th className={`${th} text-right`}>Converted</th>
            <th className={`${th} text-right`}>Lost</th>
            <th className={`${th} text-right`}>Not qualified</th>
            <th className={`${th} text-right`}>Spend</th>
            <th className={`${th} text-right`}>Per Converted order</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 50).map((r) => (
            <tr key={r.key} className="border-t border-line">
              <td className={td}>
                <span className="flex flex-col">
                  <span className="type-label text-ink">{r.ad_id ? (r.ad_name || r.ad_id) : r.product}</span>
                  {r.ad_id ? <span className="type-caption text-ink-muted">{r.product}</span> : null}
                </span>
              </td>
              <td className={`${td} text-right tabular-nums`}>{n(r.leads)}</td>
              <td className={`${td} text-right tabular-nums`}>{n(r.converted)}</td>
              <td className={`${td} text-right tabular-nums`}>{n(r.lost)}</td>
              <td className={`${td} text-right tabular-nums`}>{n(r.not_qualified)}</td>
              <td className={`${td} text-right tabular-nums`}>{rs(r.spend)}</td>
              <td className={`${td} text-right tabular-nums`}>{r.spend !== null && r.converted ? rs(r.spend / r.converted) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Scale → Lead quality: the order file → each Instant Form lead's status → Meta (Conversions API). */
export default async function LeadQuality() {
  const { user } = await requireScalePage("/scale/quality");
  const db = feederDb();
  const [{ data: uploads, error }, { data: failed }, { pages }, ds, res] = await Promise.all([
    db.from("lq_uploads").select("id, file_name, orders, covers_from, covers_to, full_export, state, counts, plan, created_at, approved_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
    db.from("lq_events").select("id, lead_id, event_name, problem").eq("user_id", user.id).eq("state", "failed").order("id", { ascending: false }).limit(50),
    leadPages(user.id).catch(() => ({ pages: [] as { id: string; name: string }[] })),
    datasets(user.id).catch(() => new Map<string, string>()),
    results(user.id).catch(() => ({ byProduct: [], byAd: [] })),
  ]);
  if (error) return <Alert tone="warning" title="Lead quality isn't ready yet">It needs database change 0064 first.</Alert>;
  const open = (uploads ?? []).find((u) => u.state === "preview");

  return (
    <div className="flex flex-col gap-6">
      <p className="type-small text-ink-muted">
        Upload your order file. Retexia matches each order to its Instant Form lead by phone and product, and after you approve, tells Meta which leads became real orders, so your ads find more real buyers.
      </p>

      <Workbench open={open ? { id: String(open.id), plan: open.plan as Plan, fileName: open.file_name as string | null } : null} />

      {failed?.length ? (
        <Section title="Not sent" description="Meta refused these events or couldn't be reached. The others were sent." aside={<RetryButton failed={failed.length} />}>
          <ul className="flex flex-col gap-1 type-small">
            {failed.slice(0, 10).map((f) => (
              <li key={f.id}><span className="tabular-nums">{f.lead_id}</span> · {f.event_name}: <span className="text-ink-muted">{f.problem}</span></li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title="Results by product" description="Leads of the last 30 days with a status, and what each Converted order cost.">
        <ResultsTable rows={res.byProduct} first="Product" />
      </Section>
      <Section title="Results by ad">
        <ResultsTable rows={res.byAd} first="Ad" />
      </Section>

      <Section title="Upload history">
        {uploads?.length ? (
          <div className="-mx-6 overflow-x-auto px-6">
            <table className="w-full min-w-[720px] border-collapse type-small">
              <thead>
                <tr className="text-left type-caption text-ink-muted">
                  <th className={th}>Uploaded</th>
                  <th className={th}>File</th>
                  <th className={th}>Lead dates</th>
                  <th className={`${th} text-right`}>Orders</th>
                  <th className={`${th} text-right`}>Converted</th>
                  <th className={`${th} text-right`}>Lost</th>
                  <th className={`${th} text-right`}>Not qualified</th>
                  <th className={`${th} text-right`}>Events</th>
                  <th className={th}>State</th>
                </tr>
              </thead>
              <tbody>
                {uploads.map((u) => {
                  const c = (u.counts ?? {}) as Record<string, number>;
                  const s = STATE[u.state as keyof typeof STATE];
                  return (
                    <tr key={u.id} className="border-t border-line">
                      <td className={td}>{when(u.created_at)}</td>
                      <td className={`${td} max-w-[200px] truncate`}>{u.file_name || "–"}</td>
                      <td className={td}>{day(u.covers_from)} – {day(u.covers_to)}{u.full_export ? "" : " (part)"}</td>
                      <td className={`${td} text-right tabular-nums`}>{n(u.orders)}</td>
                      <td className={`${td} text-right tabular-nums`}>{n(c.converted ?? 0)}</td>
                      <td className={`${td} text-right tabular-nums`}>{n(c.lost ?? 0)}</td>
                      <td className={`${td} text-right tabular-nums`}>{n(c.not_qualified ?? 0)}</td>
                      <td className={`${td} text-right tabular-nums`}>{n(c.events ?? 0)}</td>
                      <td className={td}><Badge tone={s.tone}>{s.label}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="type-small text-ink-muted">No uploads yet.</p>
        )}
      </Section>

      <DatasetForm pages={pages.map((p) => ({ id: p.id, name: p.name, dataset: ds.get(p.id) ?? "" }))} />
    </div>
  );
}
