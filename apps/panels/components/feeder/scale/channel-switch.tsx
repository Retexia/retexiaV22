"use client";

import { useState } from "react";

/**
 * What Scale works on: lead campaigns (Instant Forms). WhatsApp chat campaigns are coming soon, so
 * their numbers never mix with leads.
 */
export function ChannelSwitch() {
  const [note, setNote] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div role="radiogroup" aria-label="Campaign type" className="flex w-fit gap-1 rounded-full border border-line bg-surface-sunk p-1">
        <button type="button" role="radio" aria-checked className="rounded-full bg-surface-raised px-4 py-1.5 type-small text-ink shadow-soft focus-visible:focus-ring">
          Leads
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={false}
          aria-disabled
          onClick={() => setNote(true)}
          className="flex items-center gap-2 rounded-full px-4 py-1.5 type-small text-ink-muted focus-visible:focus-ring"
        >
          WhatsApp chats
          <span className="rounded-full bg-brand-soft px-2 py-0.5 type-caption text-brand">Coming soon</span>
        </button>
      </div>
      <p className="type-caption text-ink-muted" aria-live="polite">
        {note ? "WhatsApp chat campaigns are coming soon. Until then Scale shows and changes only your lead campaigns." : "Lead campaigns (Instant Forms) only: a lead campaign's WhatsApp chats don't count as leads."}
      </p>
    </div>
  );
}
