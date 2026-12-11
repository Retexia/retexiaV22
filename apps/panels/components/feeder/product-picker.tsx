"use client";

import { Input } from "@retexia/ui";
import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

export type PickerProduct = { id: number; name: string; code?: string; note?: string };

/** One product out of many (Feeder's whole list): type a few letters of its name or its code. */
export function ProductPicker({
  products,
  value,
  onChange,
  placeholder = "Choose a product",
  label,
  invalid,
  disabled,
}: {
  products: PickerProduct[];
  value: number | null;
  onChange: (id: number) => void;
  placeholder?: string;
  label?: string;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();
  const picked = products.find((p) => p.id === value) ?? null;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = words.length ? products.filter((p) => words.every((w) => `${p.name} ${p.code ?? ""}`.toLowerCase().includes(w))) : products;
    return hit.slice(0, 60);
  }, [products, q]);

  const choose = (id: number) => {
    onChange(id);
    setOpen(false);
    setQ("");
  };

  return (
    <div ref={box} className="relative min-w-0">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-10 w-full items-center gap-2 rounded-md border bg-surface px-3 text-left type-body focus-visible:focus-ring disabled:opacity-50 ${invalid ? "border-danger" : "border-line-strong"}`}
      >
        <span className={`min-w-0 flex-1 truncate ${picked ? "text-ink" : "text-ink-muted"}`}>{picked ? picked.name : placeholder}</span>
        <ChevronDown aria-hidden size={16} strokeWidth={1.5} className="shrink-0 text-ink-muted" />
      </button>
      {open ? (
        <div className="absolute z-30 mt-1 flex w-full min-w-80 flex-col gap-1 rounded-md border border-line bg-surface p-2 shadow-lg">
          <div className="relative">
            <Search aria-hidden size={14} strokeWidth={1.5} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted" />
            <Input
              autoFocus
              aria-label="Search products"
              aria-controls={listId}
              placeholder="Search by name or code…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && shown[0]) {
                  e.preventDefault();
                  choose(shown[0].id);
                }
                if (e.key === "Escape") setOpen(false);
              }}
              className="pl-8"
            />
          </div>
          <ul id={listId} role="listbox" className="max-h-64 overflow-y-auto">
            {shown.length ? (
              shown.map((p) => (
                <li key={p.id} role="option" aria-selected={p.id === value}>
                  <button type="button" onClick={() => choose(p.id)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left type-small text-ink hover:bg-surface-sunk focus-visible:focus-ring">
                    <Check aria-hidden size={14} className={p.id === value ? "shrink-0 text-brand" : "shrink-0 opacity-0"} />
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    {p.note ? <span className="shrink-0 type-caption text-ink-muted">{p.note}</span> : p.code ? <span className="shrink-0 type-caption text-ink-muted">{p.code}</span> : null}
                  </button>
                </li>
              ))
            ) : (
              <li className="px-2 py-1.5 type-small text-ink-muted">No product with these words.</li>
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
