"use client";

import { Button, Card, Input, Select } from "@retexia/ui";
import { ArrowDown, ArrowUp, Plus, RotateCcw, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { saveBulkColumns } from "@/app/feeder/actions";
import { DEFAULT_COLUMNS, isStandard, MAX_COLUMNS, relayout, SOURCE_KEYS, SOURCES, type BulkColumn, type CourierRow } from "@/lib/feeder/courier";

const OPTIONS = SOURCE_KEYS.map((k) => ({ value: k, label: SOURCES[k] }));

const SAMPLE: CourierRow[] = [
  { name: "Nimali Perera", address: "12 Temple Rd, Maharagama", tp_1: "0771234567", tp_2: "0711234567", price: "2490", qty: "2", item_code: "VCS-30", delivery: "400" },
];

/**
 * MetaFlow: the courier file's columns, in order, with the headings the courier wants. Every
 * Bulk create file and every Lingo order download comes out this way. Feeder keeps the standard file.
 */
export function CourierColumns({ saved, sampleProduct }: { saved: BulkColumn[] | null; sampleProduct: string | null }) {
  const router = useRouter();
  const [cols, setCols] = useState<BulkColumn[]>(saved ?? DEFAULT_COLUMNS);
  const [busy, setBusy] = useState(false);
  const changed = JSON.stringify(cols) !== JSON.stringify(saved ?? DEFAULT_COLUMNS);
  const preview = useMemo(
    () => relayout(SAMPLE, cols, [{ product_id: 1_000_000, name: sampleProduct ?? "Vitamin C Face Serum 30ml", sku: "VCS-30" }], new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(new Date())),
    [cols, sampleProduct],
  );

  const update = (i: number, c: Partial<BulkColumn>) => setCols((l) => l.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const move = (i: number, by: -1 | 1) =>
    setCols((l) => {
      const n = [...l];
      const [x] = n.splice(i, 1);
      n.splice(i + by, 0, x!);
      return n;
    });

  async function save(next: BulkColumn[] | null) {
    if (next && next.some((c) => !c.header.trim())) return toast.error("Give every column a heading.");
    setBusy(true);
    const r = await saveBulkColumns({ columns: next && !isStandard(next) ? next : null });
    setBusy(false);
    toast[r.ok ? "success" : "error"](r.message ?? "");
    if (r.ok) {
      if (!next) setCols(DEFAULT_COLUMNS);
      router.refresh();
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="type-h3 text-ink">Your courier file&apos;s columns</h2>
        <p className="type-body text-ink-muted">
          Choose the columns your courier wants, in their order, with their headings. Every courier file from Bulk create and every order download from Lingo comes out like this.
        </p>
      </div>

      <ol className="flex flex-col gap-2">
        {cols.map((c, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2 rounded-md border border-line p-2">
            <span className="w-6 text-center type-small text-ink-muted">{i + 1}</span>
            <Input aria-label={`Column ${i + 1} heading`} maxLength={60} value={c.header} onChange={(e) => update(i, { header: e.target.value })} className="min-w-0 flex-1 basis-40" />
            <div className="min-w-0 flex-1 basis-48">
              <Select
                aria-label={`Column ${i + 1} holds`}
                value={c.source}
                options={OPTIONS}
                placeholder="What goes in this column?"
                onChange={(e) => {
                  const v = e.target.value as BulkColumn["source"];
                  if (v) update(i, { source: v, value: v === "fixed" ? (c.value ?? "") : undefined });
                }}
              />
            </div>
            {c.source === "fixed" ? (
              <Input aria-label={`Column ${i + 1} text`} maxLength={100} value={c.value ?? ""} placeholder="e.g. COD" onChange={(e) => update(i, { value: e.target.value })} className="min-w-0 flex-1 basis-32" />
            ) : null}
            <span className="flex">
              <Button size="sm" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} icon={<ArrowUp aria-hidden size={14} strokeWidth={1.5} />}>
                <span className="sr-only">Move column {i + 1} up</span>
              </Button>
              <Button size="sm" variant="ghost" disabled={i === cols.length - 1} onClick={() => move(i, 1)} icon={<ArrowDown aria-hidden size={14} strokeWidth={1.5} />}>
                <span className="sr-only">Move column {i + 1} down</span>
              </Button>
              <Button size="sm" variant="ghost" disabled={cols.length === 1} onClick={() => setCols((l) => l.filter((_, j) => j !== i))} icon={<X aria-hidden size={14} strokeWidth={1.5} />}>
                <span className="sr-only">Remove column {i + 1}</span>
              </Button>
            </span>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" disabled={cols.length >= MAX_COLUMNS} icon={<Plus aria-hidden size={14} strokeWidth={1.5} />} onClick={() => setCols((l) => [...l, { header: "", source: "product" }])}>
          Add a column
        </Button>
        <Button size="sm" variant="ghost" disabled={busy || isStandard(cols)} icon={<RotateCcw aria-hidden size={14} strokeWidth={1.5} />} onClick={() => save(null)}>
          Standard columns
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        <span className="type-label text-ink">Preview</span>
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="w-full type-small">
            <thead className="bg-surface-sunk text-left text-ink">
              <tr>
                {preview[0]!.map((h, i) => (
                  <th key={i} scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                    {h || "—"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-ink-muted">
              {preview.slice(1).map((r, i) => (
                <tr key={i} className="border-t border-line">
                  {r.map((v, j) => (
                    <td key={j} className="whitespace-nowrap px-3 py-2">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <Button loading={busy} disabled={!changed} onClick={() => save(cols)}>
          Save columns
        </Button>
      </div>
    </Card>
  );
}
