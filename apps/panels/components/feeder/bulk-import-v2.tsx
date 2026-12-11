"use client";

import { Alert, Button, Card, Switch } from "@retexia/ui";
import { FileSpreadsheet, Sheet, Upload, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { saveDraft } from "@/app/feeder/(app)/drafts/actions";
import { linkForms } from "@/app/feeder/actions";
import { FacebookIcon, TikTokIcon } from "@/components/post/brand-icons";
import { isWindow, type LeadWindow } from "@/lib/feeder/bulk/leads-csv";
import { FacebookForms, type FacebookChoice } from "./bulk-facebook";
import { ProductsCard, downloadCsv } from "./bulk-import";
import { CrmLinks } from "./crm-links";
import { ProductPicker, type PickerProduct } from "./product-picker";

const MAX_TOTAL = 4 * 1024 * 1024; // what one upload can carry (hosting limit)

type Source = "facebook" | "tiktok";
const SOURCES: Record<Source, { label: string; accept: string; ok: RegExp; hint: string; icon: ReactNode; steps: ReactNode[] }> = {
  facebook: {
    label: "Facebook leads",
    accept: ".xls,.csv",
    ok: /\.(xls|csv)$/i,
    hint: ".xls or .csv from Facebook Leads Center",
    icon: <FacebookIcon size={18} />,
    steps: [
      <>Open Meta Business Suite → <strong>All tools</strong> → <strong>Leads Center</strong> (or your Page → <strong>Leads</strong>).</>,
      <>Pick the form and the dates, then <strong>Download</strong> → <strong>CSV</strong> (or XLS).</>,
      <>Drop the downloaded files here exactly as they are. Several forms at once are fine.</>,
    ],
  },
  tiktok: {
    label: "TikTok leads",
    accept: ".xlsx,.csv",
    ok: /\.(xlsx|csv)$/i,
    hint: ".xlsx or .csv from TikTok Leads Center",
    icon: <TikTokIcon size={18} />,
    steps: [
      <>Open TikTok Ads Manager → <strong>Tools</strong> → <strong>Leads Center</strong>.</>,
      <>Choose the form and dates, then <strong>Download</strong> (.xlsx or .csv).</>,
      <>Drop the downloaded files here as they are.</>,
    ],
  },
};

const CRM_STEPS: ReactNode[] = [
  <>Open your CRM / orders Google Sheet and click <strong>Share</strong>.</>,
  <>Under <strong>General access</strong> choose <strong>Anyone with the link</strong> → <strong>Viewer</strong>, then <strong>Done</strong>. (Retexia only reads it.)</>,
  <>Open the tab that has the orders, then copy the link from the browser&apos;s address bar (it ends with <code className="type-code">#gid=…</code>, which picks that tab).</>,
  <>Press <strong>Add CRM link</strong> and paste it. Add one for each sheet or tab. Links are saved to your account; tick the ones to read each time.</>,
];

type Pulled = { leads: number; forms: number; problems: string[] };
/** A lead form the worker couldn't put on a product: the seller picks it once (pre-picked when Retexia has a good guess). */
type Ask = { form: string; orders: number; file: string | null; form_id: string | null; page_id: string | null; suggestion: number | null; several: boolean };
type Result =
  | { kind: "done"; fileName: string; orders: string | null; summary: string[]; facebook: Pulled | null }
  | { kind: "problems"; problems: string[]; asks: Ask[]; choices: PickerProduct[] }
  | null;

/** "Which product is each of these forms?": one press saves the answers to My products and builds the file. */
function PickProducts({ asks, choices, problems, busy, onDone }: { asks: Ask[]; choices: PickerProduct[]; problems: string[]; busy: boolean; onDone: () => void }) {
  const [picked, setPicked] = useState<Record<string, number | null>>(() => Object.fromEntries(asks.map((a) => [a.form, a.suggestion])));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = asks.filter((a) => !picked[a.form]);
  const orders = asks.reduce((s, a) => s + a.orders, 0);

  async function save() {
    setSaving(true);
    setError(null);
    const r = await linkForms(asks.map((a) => ({ name: a.form, product_id: picked[a.form]!, form_id: a.form_id, page_id: a.page_id })));
    setSaving(false);
    if (!r.ok) {
      setError(r.message ?? "Couldn't save. Please try again.");
      return;
    }
    onDone();
  }

  return (
    <Card className="flex flex-col gap-4 border-warning/40">
      <div className="flex flex-col gap-1">
        <h2 className="type-h3 text-ink">Which product is each form?</h2>
        <p className="type-body text-ink-muted">
          {asks.length === 1 ? "This form is" : `These ${asks.length} forms are`} new to Retexia ({orders.toLocaleString("en-US")} order{orders === 1 ? "" : "s"}). Pick the product once: it&apos;s saved to My products, and the next copies of the same form (another date) are found by themselves.
          {asks.some((a) => a.suggestion) ? " Retexia's best guess is already picked: check it." : null}
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-line rounded-md border border-line">
        {asks.map((a) => (
          <li key={a.form} className="grid gap-2 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
            <div className="min-w-0">
              <p className="truncate type-label text-ink" title={a.form}>{a.form}</p>
              <p className="truncate type-caption text-ink-muted">
                {a.orders} order{a.orders === 1 ? "" : "s"}
                {a.form_id ? " · Instant Form" : a.file ? ` · ${a.file}` : ""}
                {a.several ? " · on more than one of your products" : ""}
              </p>
            </div>
            <ProductPicker label={`Product for ${a.form}`} products={choices} value={picked[a.form] ?? null} onChange={(id) => setPicked((p) => ({ ...p, [a.form]: id }))} invalid={Boolean(error) && !picked[a.form]} disabled={saving || busy} />
          </li>
        ))}
      </ul>
      {problems.length ? (
        <Alert tone="warning" title="Also fix these">
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" loading={saving || busy} disabled={missing.length > 0} onClick={save}>
          {busy ? "Building…" : "Save and build courier CSV"}
        </Button>
        {missing.length ? <span className="type-small text-ink-muted">Pick a product for {missing.length === 1 ? "1 more form" : `${missing.length} more forms`}.</span> : null}
      </div>
    </Card>
  );
}

function Steps({ title, steps }: { title: string; steps: ReactNode[] }) {
  return (
    <details className="rounded-md border border-line bg-surface-sunk px-4 py-3 type-small text-ink-muted [&_strong]:text-ink">
      <summary className="cursor-pointer type-label text-ink">{title}</summary>
      <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-5">
        {steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
    </details>
  );
}

function DropZone({ source, files, onAdd, onRemove, disabled }: { source: Source; files: File[]; onAdd: (f: File[]) => void; onRemove: (f: File) => void; disabled: boolean }) {
  const s = SOURCES[source];
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 type-label text-ink">
        {s.icon}
        {s.label}
        {files.length ? <span className="type-small text-ink-muted">· {files.length} file{files.length === 1 ? "" : "s"}</span> : null}
      </p>
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!disabled) onAdd(Array.from(e.dataTransfer.files));
        }}
        className="flex flex-col items-center gap-1.5 rounded-lg border border-dashed border-line-strong bg-surface-sunk px-4 py-7 text-center hover:border-ink-muted focus-visible:focus-ring disabled:opacity-50"
      >
        <Upload aria-hidden size={20} strokeWidth={1.5} className="text-ink-muted" />
        <span className="type-label text-ink">Drop files or choose</span>
        <span className="type-small text-ink-muted">{s.hint}</span>
      </button>
      <input
        ref={input}
        type="file"
        accept={s.accept}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          if (e.target.files) onAdd(Array.from(e.target.files));
          e.target.value = "";
        }}
      />
      {files.length ? (
        <ul className="flex flex-col divide-y divide-line rounded-md border border-line">
          {files.map((f) => (
            <li key={`${f.name}-${f.size}`} className="flex items-center gap-2 px-3 py-2">
              <FileSpreadsheet aria-hidden size={14} strokeWidth={1.5} className="shrink-0 text-ink-muted" />
              <span className="min-w-0 flex-1 truncate type-small text-ink">{f.name}</span>
              <span className="type-caption text-ink-muted">{Math.max(1, Math.round(f.size / 1024))} KB</span>
              <button type="button" disabled={disabled} onClick={() => onRemove(f)} className="rounded-full p-1 text-ink-muted hover:text-ink focus-visible:focus-ring">
                <X aria-hidden size={14} strokeWidth={1.5} />
                <span className="sr-only">Remove {f.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <Steps title={`How to download ${source === "facebook" ? "Facebook" : "TikTok"} leads`} steps={s.steps} />
    </div>
  );
}

/**
 * Bulk import v2: Facebook Instant Forms (read by Retexia, only new leads), Facebook and
 * TikTok lead files and CRM Google Sheets (view links) → one courier CSV. Any method can be
 * switched off; at least one must be on and have something in it. Lead details aren't
 * stored: they pass through to the Feeder worker and the CSV downloads to this computer
 * (Retexia only remembers up to which lead each form was taken).
 */
export type BulkDraft = { useImport?: boolean; useCrm?: boolean; chosen?: string[]; useFacebook?: boolean; fbWindow?: string; fbSkip?: string[] };

export function BulkImportV2({ productCount, crmLinks, draft = null }: { productCount: number; crmLinks: string[]; draft?: BulkDraft | null }) {
  const [useFacebook, setUseFacebook] = useState(draft?.useFacebook ?? true);
  const [fbWindow, setFbWindow] = useState<LeadWindow>(isWindow(draft?.fbWindow) ? draft.fbWindow : "new");
  const [fbSkip, setFbSkip] = useState<string[]>(Array.isArray(draft?.fbSkip) ? draft.fbSkip.slice(0, 500) : []);
  const [fb, setFb] = useState<FacebookChoice>({ forms: [], leads: 0, checking: false });
  const [refresh, setRefresh] = useState(0);
  const [useImport, setUseImport] = useState(draft?.useImport ?? true);
  const [useCrm, setUseCrm] = useState(draft?.useCrm ?? crmLinks.length > 0);
  const [files, setFiles] = useState<Record<Source, File[]>>({ facebook: [], tiktok: [] });
  const [chosen, setChosen] = useState<string[]>(draft?.chosen ? draft.chosen.filter((l) => crmLinks.includes(l)) : crmLinks);
  // The draft: your choices are kept on Retexia (lead files from your computer have to be added again).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => void saveDraft({ tool: "bulk_create", data: { useImport, useCrm, chosen, useFacebook, fbWindow, fbSkip } }), 800);
    return () => clearTimeout(t);
  }, [useImport, useCrm, chosen, useFacebook, fbWindow, fbSkip]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [error, setError] = useState<string | null>(null);

  const fileCount = files.facebook.length + files.tiktok.length;
  const total = [...files.facebook, ...files.tiktok].reduce((s, f) => s + f.size, 0);
  // Saved links ticked for this build (a removed link drops out).
  const filled = chosen.filter((l) => crmLinks.includes(l));

  // Something to build from: the ticked forms' leads, the files, the ticked CRM sheets (only the methods switched on).
  const has = { facebook: useFacebook && fb.forms.length > 0, files: useImport && fileCount > 0, crm: useCrm && filled.length > 0 };
  const problem = !useFacebook && !useImport && !useCrm
    ? "Turn on at least one: Instant Forms, lead files or CRM sheets."
    : useFacebook && fb.checking && !has.files && !has.crm
      ? "Checking your Instant Forms…"
      : !has.facebook && !has.files && !has.crm
        ? [useFacebook ? "no new Instant Form leads" : null, useImport ? "no lead files" : null, useCrm ? "no CRM sheet ticked" : null].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase()) + ". Nothing to build yet."
        : useImport && total > MAX_TOTAL
          ? "The lead files are over 4 MB together. Build in two goes (a few files each time)."
          : null;

  const add = (source: Source, picked: File[]) => {
    const s = SOURCES[source];
    const bad = picked.filter((f) => !s.ok.test(f.name));
    setError(bad.length ? `${s.label}: only ${s.hint.split(" from")[0]} files (${bad.map((f) => f.name).join(", ")}).` : null);
    setFiles((cur) => ({ ...cur, [source]: [...cur[source], ...picked.filter((f) => s.ok.test(f.name) && !cur[source].some((c) => c.name === f.name && c.size === f.size))] }));
    setResult(null);
  };

  async function build() {
    setBusy(true);
    setError(null);
    setResult(null);
    const fd = new FormData();
    if (useImport) {
      for (const f of files.facebook) fd.append("facebook", f, f.name);
      for (const f of files.tiktok) fd.append("tiktok", f, f.name);
    }
    if (useCrm) for (const l of filled) fd.append("crm", l);
    if (has.facebook) {
      for (const id of fb.forms) fd.append("fb_form", id);
      fd.append("fb_window", fbWindow);
    }
    try {
      const res = await fetch("/api/feeder/bulk-import", { method: "POST", body: fd });
      if (res.ok && (res.headers.get("content-type") ?? "").includes("text/csv")) {
        let facebook: Pulled | null = null;
        try {
          const h = res.headers.get("x-feeder-facebook");
          facebook = h ? (JSON.parse(decodeURIComponent(h)) as Pulled) : null;
        } catch {
          facebook = null;
        }
        setResult({ kind: "done", ...(await downloadCsv(res)), facebook });
        setFiles({ facebook: [], tiktok: [] });
        // Those leads are taken: the forms show only newer ones now.
        if (facebook?.forms) setRefresh((r) => r + 1);
      } else {
        const json = (await res.json().catch(() => null)) as { problems?: string[]; error?: string; unknown?: Ask[]; choices?: PickerProduct[] } | null;
        if (json?.problems?.length || json?.unknown?.length) setResult({ kind: "problems", problems: json.problems ?? [], asks: json.unknown ?? [], choices: json.choices ?? [] });
        else setError(json?.error ?? `Something went wrong (${res.status}). Please try again.`);
      }
    } catch {
      setError("Couldn't reach Retexia. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <ProductsCard count={productCount} />

      <FacebookForms
        on={useFacebook}
        onOn={setUseFacebook}
        period={fbWindow}
        onPeriod={setFbWindow}
        skip={fbSkip}
        onSkip={setFbSkip}
        onChoice={setFb}
        refresh={refresh}
        disabled={busy}
      />

      <Card className="flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 className="type-h3 text-ink">2. Import lead files</h2>
            <p className="type-body text-ink-muted">TikTok lead files, or Facebook ones from Pages Retexia can&apos;t read. As many as you like. Column names don&apos;t matter: Retexia finds the name, phone, address and product.</p>
          </div>
          <Switch checked={useImport} onCheckedChange={setUseImport} label={useImport ? "On" : "Off"} />
        </div>
        {useImport ? (
          <div className="grid gap-6 lg:grid-cols-2">
            {(["facebook", "tiktok"] as const).map((s) => (
              <DropZone
                key={s}
                source={s}
                files={files[s]}
                disabled={busy}
                onAdd={(f) => add(s, f)}
                onRemove={(f) => setFiles((cur) => ({ ...cur, [s]: cur[s].filter((x) => x !== f) }))}
              />
            ))}
          </div>
        ) : (
          <p className="type-small text-ink-muted">Off: lead files are not used this time.</p>
        )}
      </Card>

      <Card className="flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 className="flex items-center gap-2 type-h3 text-ink">
              <Sheet aria-hidden size={18} strokeWidth={1.5} />
              3. CRM sheets
            </h2>
            <p className="type-body text-ink-muted">Orders from your CRM or order Google Sheets, read straight from their view links every time you build. Your links are saved to your account; tick the ones to use. Any column names.</p>
          </div>
          <Switch checked={useCrm} onCheckedChange={setUseCrm} label={useCrm ? "On" : "Off"} />
        </div>
        {useCrm ? (
          <div className="flex flex-col gap-3">
            <CrmLinks links={crmLinks} selected={filled} onSelectedChange={setChosen} />
            <Steps title="How to get a CRM sheet link" steps={CRM_STEPS} />
          </div>
        ) : (
          <p className="type-small text-ink-muted">Off: CRM sheets are not read this time.</p>
        )}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="type-h3 text-ink">4. Build one courier file</h2>
        <p className="type-body text-ink-muted">
          Everything that&apos;s switched on goes into one CSV, with each order matched to your products (price, item code, delivery). The same lead from a form and a file is kept once. It downloads to this computer; Retexia keeps no orders, only up to which lead each form was taken.
        </p>
        {problem ? <p className="type-small text-ink-muted">{problem}</p> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Button className="self-start" size="lg" loading={busy} disabled={Boolean(problem)} onClick={build}>
          {busy ? "Building… (up to a minute)" : "Build courier CSV"}
        </Button>
      </Card>

      {result?.kind === "done" ? (
        <Alert tone="success" title={`${result.fileName} downloaded`}>
          <ul className="flex flex-col gap-0.5">
            {result.facebook ? <li>From Instant Forms: {result.facebook.leads.toLocaleString("en-US")} lead{result.facebook.leads === 1 ? "" : "s"} ({result.facebook.forms} form{result.facebook.forms === 1 ? "" : "s"}). The next build takes only newer ones.</li> : null}
            {result.summary.map((line) => (
              <li key={line}>{line}</li>
            ))}
            {result.facebook?.problems.map((p) => (
              <li key={p} className="text-warning">{p}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
      {result?.kind === "problems" && result.asks.length ? (
        <PickProducts key={result.asks.map((a) => a.form).join("|")} asks={result.asks} choices={result.choices} problems={result.problems} busy={busy} onDone={build} />
      ) : null}
      {result?.kind === "problems" && !result.asks.length ? (
        <Alert
          tone="danger"
          title="The courier file was not created"
          action={
            <Button href="/products" size="sm" variant="secondary">
              My products
            </Button>
          }
        >
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            {result.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
    </div>
  );
}
