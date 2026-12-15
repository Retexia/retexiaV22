"use client";

import { Alert, Badge, Button, Checkbox, Field, Input, Select } from "@retexia/ui";
import { useState } from "react";
import { approveOrders, discardPreview, previewOrders, retryEvents, saveDataset, type PreviewInput } from "@/app/feeder/(app)/scale/quality/actions";
import { Section, useAct } from "@/components/feeder/auto-comment/shared";
import type { Plan } from "@/lib/feeder/scale/quality-data";
import type { Review } from "@/lib/feeder/scale/quality";

const th = "px-3 py-2 font-normal";
const td = "px-3 py-2.5";
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000 + 5.5 * 3_600_000).toISOString().slice(0, 10);
const TONE = { Converted: "success", Intake: "brand", Lost: "danger", "Not qualified": "neutral" } as const;

type Answers = Pick<PreviewInput, "statuses" | "confirmed">;

type Open = { id: string; plan: Plan; fileName: string | null } | null;

/** Upload (the order file and the two questions Not qualified depends on), then the preview. */
export function Workbench({ open }: { open: Open }) {
  const { pending, go } = useAct();
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [from, setFrom] = useState(daysAgo(7));
  const [to, setTo] = useState(daysAgo(0));
  const [full, setFull] = useState(false);
  const preview = (answers: Answers = { statuses: {}, confirmed: {} }) =>
    file ? go(() => previewOrders({ text: file.text, file_name: file.name, from, to, full, ...answers })) : Promise.resolve(null);

  return (
    <>
    <Section title="Upload the order file" description="Your daily order export (CSV). Only the invoice, phone, product and status columns are read; names and addresses are dropped, and phone numbers are never saved.">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void preview();
        }}
      >
        <Field label="Order file (CSV)" required>
          <Input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              setFile(f ? { name: f.name, text: await f.text() } : null);
            }}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Leads from" required hint="The first day of leads this file covers.">
            <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="Leads to" required hint="The last day of leads this file covers.">
            <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
        <Checkbox
          checked={full}
          onChange={(e) => setFull(e.target.checked)}
          label="This is a full export: every order of these dates is in the file"
          description="Only then can a lead with no order become Not qualified (and only when it is over 48 hours old, has a valid phone and its product is in the file). Leave it off for a part of the orders."
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!file || pending}>{pending ? "Matching…" : "Match to my leads"}</Button>
          {open ? <span className="type-small text-ink-muted">This replaces the preview below.</span> : null}
        </div>
      </form>
    </Section>
    {open ? <Preview key={open.id} {...open} rerun={file ? preview : null} /> : null}
    </>
  );
}

function Lead({ id, plan }: { id: string; plan: Plan }) {
  const m = plan.leads[id];
  return (
    <span className="flex flex-col">
      <span className="type-label tabular-nums text-ink">{id}</span>
      {m ? <span className="type-caption text-ink-muted">{[m.product_name, when(m.created)].filter(Boolean).join(" · ")}</span> : null}
    </span>
  );
}

const REVIEW: Record<Review["kind"], string> = {
  unknown_status: "Status Retexia doesn't know",
  damaged_phone: "Damaged phone number",
  duplicate_only: "Duplicate order with no other order",
  no_product: "Order with no product name",
  no_lead: "No lead found for this phone",
};

/** The preview: what would change, the review list, and Approve. */
function Preview({ id, plan, fileName, rerun }: { id: string; plan: Plan; fileName: string | null; rerun: ((a: Answers) => Promise<unknown>) | null }) {
  const { pending, go } = useAct();
  const [nq, setNq] = useState(false);
  const [statuses, setStatuses] = useState<Answers["statuses"]>({});
  const [confirmed, setConfirmed] = useState<Answers["confirmed"]>({});
  const changing = plan.rows.filter((r) => r.events.length || r.before !== r.status);
  const events = plan.rows.filter((r) => !r.saved_only).reduce((s, r) => s + r.events.length, 0);
  const count = (s: string) => plan.rows.filter((r) => r.status === s).length;
  const blocked = plan.unknown.length > 0 || plan.missingDataset.length > 0;

  return (
    <Section title="Preview" description={`${fileName ?? "Order file"}: nothing is sent to Meta until you press Approve.`}>
      <div className="flex flex-wrap gap-2">
        <Badge tone="success">{count("Converted")} Converted</Badge>
        <Badge tone="brand">{count("Intake")} Intake</Badge>
        <Badge tone="danger">{count("Lost")} Lost</Badge>
        <Badge tone="neutral">{plan.notQualified} Not qualified</Badge>
        <Badge tone="neutral">{plan.repeats.length} repeat leads left as they are</Badge>
        {plan.review.length ? <Badge tone="warning">{plan.review.length} to review</Badge> : null}
        <Badge tone="brand">{events} events for Meta</Badge>
      </div>
      {plan.problems.map((p) => <Alert key={p} tone="warning">{p}</Alert>)}
      {plan.missingDataset.length ? <Alert tone="warning" title="Add a dataset first">Some leads are on a Page with no dataset. Add it in Settings below, then match the file again.</Alert> : null}

      {plan.unknown.length ? (
        <Alert tone="warning" title="Statuses Retexia doesn't know">
          <div className="mt-2 flex flex-col gap-3">
            {plan.unknown.map((s) => (
              <Field key={s} label={`"${s}" means`}>
                <Select
                  value={statuses[s] ?? ""}
                  placeholder="Choose…"
                  options={[{ value: "Converted", label: "Converted (a real order)" }, { value: "Intake", label: "Intake (still open)" }, { value: "Lost", label: "Lost (cancelled)" }, { value: "skip", label: "Leave these orders out" }]}
                  onChange={(e) => setStatuses({ ...statuses, [s]: e.target.value as Answers["statuses"][string] })}
                />
              </Field>
            ))}
          </div>
        </Alert>
      ) : null}

      {plan.review.length ? (
        <div className="flex flex-col gap-2">
          <h3 className="type-label text-ink">Review list</h3>
          <div className="-mx-6 overflow-x-auto px-6">
            <table className="w-full min-w-[640px] border-collapse type-small">
              <thead>
                <tr className="text-left type-caption text-ink-muted">
                  <th className={th}>Row</th>
                  <th className={th}>Invoice</th>
                  <th className={th}>Why</th>
                  <th className={th}>Possible lead</th>
                </tr>
              </thead>
              <tbody>
                {plan.review.map((r, i) => (
                  <tr key={i} className="border-t border-line align-top">
                    <td className={`${td} tabular-nums`}>{"row" in r ? r.row : r.rows.join(", ")}</td>
                    <td className={td}>{"invoice" in r ? r.invoice || "–" : r.status}</td>
                    <td className={td}>{REVIEW[r.kind]}</td>
                    <td className={td}>
                      {r.kind === "damaged_phone" ? (
                        r.leads.length ? (
                          <Select
                            value={confirmed[String(r.row)] ?? ""}
                            placeholder="Not sure yet"
                            options={[...r.leads.map((l) => ({ value: l, label: `${l}${plan.leads[l] ? ` · ${when(plan.leads[l]!.created)}` : ""}` })), { value: "none", label: "None of these" }]}
                            onChange={(e) => setConfirmed({ ...confirmed, [String(r.row)]: e.target.value === "none" ? "" : e.target.value })}
                          />
                        ) : (
                          <span className="text-ink-muted">No lead ends with these digits</span>
                        )
                      ) : r.kind === "duplicate_only" && r.lead ? (
                        <Lead id={r.lead} plan={plan} />
                      ) : r.kind === "no_product" ? (
                        <span className="text-ink-muted">{r.leads.length} lead{r.leads.length === 1 ? "" : "s"} with this phone. Add the product name to the order and upload again.</span>
                      ) : (
                        <span className="text-ink-muted">–</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {Object.keys(statuses).length || Object.keys(confirmed).length ? (
        <div>
          <Button variant="secondary" disabled={pending || !rerun} onClick={() => void rerun?.({ statuses, confirmed })}>Match again with my answers</Button>
          {!rerun ? <p className="mt-1 type-caption text-ink-muted">Choose the file above again first (it is not kept).</p> : null}
        </div>
      ) : null}

      {changing.length ? (
        <div className="flex flex-col gap-2">
          <h3 className="type-label text-ink">What changes ({changing.length})</h3>
          <div className="-mx-6 max-h-[420px] overflow-auto px-6">
            <table className="w-full min-w-[640px] border-collapse type-small">
              <thead>
                <tr className="text-left type-caption text-ink-muted">
                  <th className={th}>Lead</th>
                  <th className={th}>Before</th>
                  <th className={th}>Now</th>
                  <th className={th}>Events for Meta</th>
                </tr>
              </thead>
              <tbody>
                {changing.map((r) => (
                  <tr key={r.lead} className="border-t border-line align-top">
                    <td className={td}><Lead id={r.lead} plan={plan} /></td>
                    <td className={`${td} text-ink-muted`}>{r.before ?? "New"}</td>
                    <td className={td}>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={TONE[r.status]}>{r.status}</Badge>
                        {r.flags.includes("product_mismatch") ? <Badge tone="warning">Product mismatch</Badge> : null}
                      </span>
                    </td>
                    <td className={`${td} text-ink-muted`}>{r.saved_only ? "Saved only (over 7 days old)" : r.events.join(", ") || "None"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="type-small text-ink-muted">No lead changes: every status is already up to date.</p>
      )}

      {plan.askAgain ? (
        <Alert tone="warning" title={`${plan.notQualified} leads would become Not qualified`}>
          That is over half of the leads in these dates. Is the file really a full export of them?
          <Checkbox className="mt-2" checked={nq} onChange={(e) => setNq(e.target.checked)} label="Yes, mark them Not qualified" description="Left off, they are left out and everything else is sent." />
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Button disabled={pending || blocked} onClick={() => void go(() => approveOrders(id, nq))}>{pending ? "Sending…" : "Approve and send to Meta"}</Button>
        <Button variant="secondary" disabled={pending} onClick={() => void go(() => discardPreview(id))}>Discard</Button>
      </div>
    </Section>
  );
}

export function RetryButton({ failed }: { failed: number }) {
  const { pending, go } = useAct();
  return (
    <Button variant="secondary" disabled={pending} onClick={() => void go(() => retryEvents())}>
      {pending ? "Sending…" : `Try again (${failed})`}
    </Button>
  );
}

/** Settings: the dataset of each Facebook Page. */
export function DatasetForm({ pages }: { pages: { id: string; name: string; dataset: string }[] }) {
  const { pending, go } = useAct();
  const [values, setValues] = useState(Object.fromEntries(pages.map((p) => [p.id, p.dataset])));
  return (
    <Section title="Settings" description="The Meta dataset each Page's lead events go to (Events Manager → Datasets → the ID under its name).">
      {pages.length ? (
        <div className="flex flex-col gap-3">
          {pages.map((p) => (
            <form
              key={p.id}
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void go(() => saveDataset(p.id, values[p.id] ?? ""));
              }}
            >
              <Field label={p.name} className="min-w-[260px] flex-1">
                <Input inputMode="numeric" placeholder="Dataset ID" value={values[p.id] ?? ""} onChange={(e) => setValues({ ...values, [p.id]: e.target.value })} />
              </Field>
              <Button type="submit" variant="secondary" disabled={pending}>Save</Button>
            </form>
          ))}
        </div>
      ) : (
        <p className="type-small text-ink-muted">Connect your Meta Business portfolio in Connections first.</p>
      )}
    </Section>
  );
}
