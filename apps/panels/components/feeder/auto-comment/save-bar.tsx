"use client";

import { Button } from "@retexia/ui";

/** Stays at the bottom while you edit a settings tab. */
export function SaveBar({ dirty, pending, onSave, onReset }: { dirty: boolean; pending: boolean; onSave: () => void; onReset: () => void }) {
  return (
    <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-3 rounded-full border border-line bg-surface-raised/95 px-4 py-2 shadow-soft backdrop-blur">
      <span className="type-small text-ink-muted">{dirty ? "You have changes that aren't saved" : "Everything is saved"}</span>
      {dirty ? (
        <Button size="sm" variant="ghost" onClick={onReset} disabled={pending}>
          Undo changes
        </Button>
      ) : null}
      <Button size="sm" onClick={onSave} disabled={pending || !dirty}>
        Save
      </Button>
    </div>
  );
}
