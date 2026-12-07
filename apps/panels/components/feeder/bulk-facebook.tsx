"use client";

import { Alert, Badge, Button, Card, Select, Switch } from "@retexia/ui";
import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { checkFacebookLeads } from "@/app/feeder/(app)/[pkg]/actions";
import { FacebookIcon } from "@/components/post/brand-icons";
import type { FacebookLeads, FormCheck } from "@/lib/feeder/bulk/facebook";
import { FIRST_TIME_HOURS, WINDOWS, type LeadWindow } from "@/lib/feeder/bulk/leads-csv";

const n = (x: number) => x.toLocaleString("en-US");

/** What the build takes from Facebook: the ticked forms that have leads, and how many. */
export type FacebookChoice = { forms: string[]; leads: number; checking: boolean };

/**
 * Bulk create → 1. Facebook Instant Forms. Retexia reads the forms' leads itself (no
 * downloading): it checks how many are new on each form, the seller unticks any they
 * don't want, and the build takes them. Unticked forms are remembered (the draft).
 */
export function FacebookForms({
  on,
  onOn,
  period,
  onPeriod,
  skip,
  onSkip,
  onChoice,
  refresh,
  disabled,
}: {
  on: boolean;
  onOn: (v: boolean) => void;
  period: LeadWindow;
  onPeriod: (w: LeadWindow) => void;
  skip: string[];
  onSkip: (ids: string[]) => void;
  onChoice: (c: FacebookChoice) => void;
  /** Changes after each courier file: check again. */
  refresh: number;
  disabled: boolean;
}) {
  const [data, setData] = useState<FacebookLeads | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const asked = useRef(0);

  const check = useCallback(async (w: LeadWindow) => {
    const id = ++asked.current;
    setChecking(true);
    setError(null);
    const r = await checkFacebookLeads({ period: w }).catch(() => ({ ok: false as const, message: "Couldn't reach Retexia. Check your connection and try again." }));
    if (id !== asked.current) return; // a newer check is running
    if (r.ok && r.data) setData(r.data);
    else setError(r.ok ? null : r.message);
    setChecking(false);
  }, []);

  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => void check(period), 0);
    return () => clearTimeout(t);
  }, [on, period, refresh, check]);

  const withLeads = useMemo(() => (data?.forms ?? []).filter((f) => (f.fresh ?? 0) > 0), [data]);
  const quiet = useMemo(() => (data?.forms ?? []).filter((f) => f.fresh === 0), [data]);
  const failed = useMemo(() => (data?.forms ?? []).filter((f) => f.problem), [data]);
  const chosen = withLeads.filter((f) => !skip.includes(f.id));
  const leads = chosen.reduce((s, f) => s + (f.fresh ?? 0), 0);

  const chosenKey = chosen.map((f) => f.id).join();
  useEffect(() => {
    onChoice({ forms: on ? chosen.map((f) => f.id) : [], leads: on ? leads : 0, checking: on && checking });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosenKey, leads, on, checking]);

  const toggle = (f: FormCheck) => onSkip(skip.includes(f.id) ? skip.filter((x) => x !== f.id) : [...skip, f.id]);

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="flex items-center gap-2 type-h3 text-ink">
            <FacebookIcon size={18} />
            1. Facebook Instant Forms
          </h2>
          <p className="type-body text-ink-muted">
            Retexia reads your forms&apos; leads straight from Facebook: nothing to download. Each courier file takes only the leads that came in after the last one, so no order is sent twice.
          </p>
        </div>
        <Switch checked={on} onCheckedChange={onOn} label={on ? "On" : "Off"} />
      </div>

      {!on ? (
        <p className="type-small text-ink-muted">Off: Instant Forms are not read this time.</p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-56 flex-col gap-1.5">
              <span className="type-label text-ink">Leads to take</span>
              <Select
                // The Select's own first option ("") is "New since my last courier file".
                value={period === "new" ? "" : period}
                disabled={disabled}
                onChange={(e) => onPeriod((e.target.value || "new") as LeadWindow)}
                options={Object.entries(WINDOWS).filter(([value]) => value !== "new").map(([value, label]) => ({ value, label }))}
                placeholder={WINDOWS.new}
              />
            </label>
            <Button variant="secondary" disabled={disabled || checking} loading={checking} onClick={() => void check(period)}>
              {checking ? null : <RefreshCw aria-hidden size={14} strokeWidth={1.75} />} {checking ? "Checking your forms…" : "Check again"}
            </Button>
          </div>
          {period === "new" ? (
            <p className="type-caption text-ink-muted">A form Retexia hasn&apos;t read before starts with its last {FIRST_TIME_HOURS} hours. Need older leads again? Pick &ldquo;Last 3 days&rdquo; or &ldquo;Last 7 days&rdquo;.</p>
          ) : (
            <p className="type-caption text-ink-muted">Every lead of this period is taken again, even ones already in an earlier courier file.</p>
          )}

          {error ? <Alert tone="danger">{error}</Alert> : null}

          {data && !data.ready ? (
            <Alert
              tone="warning"
              title="Connect Facebook first"
              action={
                <Button href="/connections#facebook" size="sm" variant="secondary">
                  Connections
                </Button>
              }
            >
              {data.problem}
            </Alert>
          ) : null}

          {data?.pages.filter((p) => p.problem).map((p) => (
            <Alert key={p.id} tone="warning" title={p.name}>
              {p.problem}
            </Alert>
          ))}

          {data?.ready ? (
            withLeads.length ? (
              <ul className="flex flex-col divide-y divide-line rounded-md border border-line">
                {withLeads.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 px-3 py-2.5">
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-[var(--rx-brand)]"
                      checked={!skip.includes(f.id)}
                      disabled={disabled}
                      aria-label={`Take the leads of ${f.name}`}
                      onChange={() => toggle(f)}
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate type-label text-ink" title={f.name}>{f.name}</span>
                      <span className="type-caption text-ink-muted">
                        {f.page_name}
                        {f.status !== "ACTIVE" ? " · archived" : ""}
                        {period === "new" && f.first ? ` · first time: last ${FIRST_TIME_HOURS} hours` : ""}
                      </span>
                    </div>
                    <Badge tone={skip.includes(f.id) ? "neutral" : "brand"}>
                      {`${n(f.fresh ?? 0)}${f.more ? "+" : ""}${period === "new" ? " new" : ""} lead${f.fresh === 1 && !f.more ? "" : "s"}`}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : !checking ? (
              <p className="type-small text-ink-muted">
                {period === "new" ? "No new leads since your last courier file." : "No leads in this period."} {data.forms.length ? `(${n(data.forms.length)} form${data.forms.length === 1 ? "" : "s"} checked.)` : "No Instant Forms on your Pages yet."}
              </p>
            ) : null
          ) : null}

          {failed.length ? (
            <Alert tone="warning" title={`${failed.length} form${failed.length === 1 ? "" : "s"} couldn't be read`}>
              <ul className="flex flex-col gap-1">
                {failed.slice(0, 5).map((f) => (
                  <li key={f.id}>
                    <strong>{f.name}</strong>: {f.problem}
                  </li>
                ))}
              </ul>
            </Alert>
          ) : null}

          {data?.ready && quiet.length ? (
            <details className="type-small text-ink-muted">
              <summary className="cursor-pointer">
                {n(quiet.length)} other form{quiet.length === 1 ? "" : "s"} with nothing {period === "new" ? "new" : "in this period"}
              </summary>
              <p className="mt-1.5">{quiet.slice(0, 60).map((f) => f.name).join(" · ")}{quiet.length > 60 ? " …" : ""}</p>
            </details>
          ) : null}

          {chosen.length ? (
            <p className="type-small text-ink">
              <strong>{n(leads)}</strong> lead{leads === 1 ? "" : "s"} from {chosen.length} form{chosen.length === 1 ? "" : "s"} go into the courier file.
            </p>
          ) : null}
        </div>
      )}
    </Card>
  );
}
