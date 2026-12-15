/**
 * Scale → Lead quality: the seller's daily order file matched to their Instant Form leads,
 * so Meta learns which leads became real orders (Conversions API, CRM events).
 *
 * Pure (no server imports): the panel and scripts/test-lead-quality.mjs use the same code.
 * Names and addresses in the file are dropped while reading. Phones are kept only in
 * memory for the match and never saved.
 */

export type Status = "Intake" | "Converted" | "Lost" | "Not qualified";

/** The order file's statuses. Anything else is asked, never guessed. */
export const FILE_STATUSES: Record<string, Status | "duplicate"> = {
  pending: "Intake",
  "cancel order": "Lost",
  "out confirm": "Converted",
  "dispatched order": "Converted",
  packed: "Converted",
  "duplicate order": "duplicate",
};

/** Several orders from one customer: the best one counts. */
const RANK: Record<string, number> = { Converted: 3, Intake: 2, Lost: 1 };

export type Phone = { kind: "ok"; key: string } | { kind: "damaged"; tail: string } | { kind: "missing" };

/**
 * One Sri Lankan mobile number in any usual form: 0771234567, 771234567, 94771234567,
 * +94 77 123 4567, 0094771234567 → "94771234567". "00" + 8 digits (a number that lost its
 * first digits) is "damaged": only its last 8 digits are known.
 */
export function phoneOf(raw: unknown): Phone {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return { kind: "missing" };
  if (/^00\d{8}$/.test(digits)) return { kind: "damaged", tail: digits.slice(2) };
  const local = digits.replace(/^0094/, "").replace(/^94/, "").replace(/^0/, "");
  if (/^7\d{8}$/.test(local)) return { kind: "ok", key: `94${local}` };
  return { kind: "missing" };
}

export type Order = {
  /** The file's row (from 2), for the review list. */
  row: number;
  invoice: string;
  product: string;
  /** The file's own status, as written. */
  status: string;
  phone: Phone;
};

export type ReadFile = { orders: Order[]; products: string[]; unknownStatuses: string[]; problem: string | null };

/** CSV with quotes, commas and line breaks inside quotes. */
export function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const s = text.replace(/^\uFEFF/, "");
  const endCell = () => {
    row.push(cell);
    cell = "";
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") endCell();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      endRow();
    } else cell += c;
  }
  if (cell || row.length) endRow();
  return rows.filter((r) => r.some((x) => x.trim()));
}

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Product names as the file and the forms write them: "Joint Pain Relief  Plus +  30ml" = "joint pain relief plus 30ml". */
export const productKey = (s: string) =>
  String(s ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

/** Reads the order file. Only invoice, phone, product and status are kept. */
export function readOrders(text: string): ReadFile {
  const rows = csvRows(text);
  if (rows.length < 2) return { orders: [], products: [], unknownStatuses: [], problem: "The file is empty." };
  const head = rows[0]!.map(key);
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const at = { invoice: col("invoice", "order", "order id", "order no"), phone: col("phone", "phone number", "mobile", "contact"), product: col("product name", "product", "item"), status: col("status", "order status") };
  const missing = Object.entries(at).filter(([k, i]) => i < 0 && k !== "invoice").map(([k]) => k);
  if (missing.length) return { orders: [], products: [], unknownStatuses: [], problem: `The file needs a ${missing.join(", ")} column.` };
  const orders: Order[] = rows.slice(1).map((r, i) => ({
    row: i + 2,
    invoice: at.invoice >= 0 ? String(r[at.invoice] ?? "").trim() : "",
    product: String(r[at.product] ?? "").replace(/\s+/g, " ").trim(),
    status: String(r[at.status] ?? "").replace(/\s+/g, " ").trim(),
    phone: phoneOf(r[at.phone]),
  }));
  const products = [...new Set(orders.map((o) => o.product).filter(Boolean))];
  const unknownStatuses = [...new Set(orders.map((o) => o.status).filter((s) => !(s.toLowerCase() in FILE_STATUSES)))];
  return { orders, products, unknownStatuses, problem: null };
}

export type Lead = {
  id: string;
  created_time: string;
  form_id: string;
  ad_id: string | null;
  /** The product this lead's form is for (Bulk create's form → product), or null. */
  product: string | null;
  phone: Phone;
};

/** What the seller said when uploading: which lead dates the file covers, and is it everything? */
export type Coverage = { from: string; to: string; full: boolean };

export type Review =
  | { kind: "unknown_status"; status: string; rows: number[] }
  | { kind: "damaged_phone"; row: number; invoice: string; tail: string; leads: string[] }
  | { kind: "duplicate_only"; row: number; invoice: string; lead: string | null }
  | { kind: "no_product"; row: number; invoice: string; leads: string[] }
  | { kind: "no_lead"; row: number; invoice: string };

export type Decision = {
  lead: string;
  status: Status;
  /** The orders behind it (invoice numbers). */
  invoices: string[];
  flags: ("product_mismatch")[];
};

export type Outcome = {
  decisions: Decision[];
  /** Leads that would become Not qualified, before the 50% check. */
  notQualified: string[];
  /** Repeat leads of a customer whose first lead got the order: left as they are. */
  repeats: string[];
  review: Review[];
  /** More than half of the leads in the dates would be Not qualified: ask again before using them. */
  askAgain: boolean;
};

const HOURS_48 = 48 * 3600_000;

/**
 * Matches the file to the leads.
 *   - by phone and product, never by name;
 *   - several orders from one customer = one lead (Converted, then Intake, then Lost);
 *   - same phone, other product: the lead counts, flagged "Product mismatch";
 *   - "Duplicate Order" follows the customer's other order; alone, it goes to review;
 *   - a damaged phone shows its possible leads for the seller to confirm;
 *   - a customer's repeat leads stay as they are (the first lead takes the order);
 *   - a lead with no order is Not qualified only when it is safe (see notQualifiedOk).
 */
export function match(file: ReadFile, leads: Lead[], coverage: Coverage, now = new Date(), confirmed: Record<string, string> = {}): Outcome {
  const review: Review[] = [];
  const unknown = new Map<string, number[]>();
  const byPhone = new Map<string, Lead[]>();
  for (const l of leads) if (l.phone.kind === "ok") byPhone.set(l.phone.key, [...(byPhone.get(l.phone.key) ?? []), l]);
  for (const list of byPhone.values()) list.sort((a, b) => a.created_time.localeCompare(b.created_time) || a.id.localeCompare(b.id));

  // Orders per customer. A damaged phone the seller confirmed counts as that lead's phone.
  const customers = new Map<string, Order[]>();
  const leadById = new Map(leads.map((l) => [l.id, l]));
  /** Phones with something waiting for review: their leads are never Not qualified. */
  const pending = new Set<string>();
  for (const o of file.orders) {
    const mapped = FILE_STATUSES[o.status.toLowerCase()];
    if (!mapped) {
      unknown.set(o.status, [...(unknown.get(o.status) ?? []), o.row]);
      continue;
    }
    let phone = o.phone.kind === "ok" ? o.phone.key : null;
    if (o.phone.kind === "damaged") {
      const sure = confirmed[String(o.row)] ? leadById.get(confirmed[String(o.row)]!) : undefined;
      if (sure?.phone.kind === "ok") phone = sure.phone.key;
      else {
        const tail = o.phone.tail;
        const maybe = leads.filter((l) => l.phone.kind === "ok" && l.phone.key.endsWith(tail));
        review.push({ kind: "damaged_phone", row: o.row, invoice: o.invoice, tail, leads: maybe.map((l) => l.id) });
        // Until the seller decides, those leads are never Not qualified.
        for (const l of maybe) if (l.phone.kind === "ok") pending.add(l.phone.key);
        continue;
      }
    }
    if (!phone) {
      review.push({ kind: "no_lead", row: o.row, invoice: o.invoice });
      continue;
    }
    customers.set(phone, [...(customers.get(phone) ?? []), o]);
  }
  for (const [status, rows] of unknown) review.push({ kind: "unknown_status", status, rows });

  const decisions: Decision[] = [];
  const touched = new Set<string>();
  const repeats: string[] = [];
  const held = pending;

  for (const [phone, orders] of customers) {
    const theirs = byPhone.get(phone) ?? [];
    const real = orders.filter((o) => FILE_STATUSES[o.status.toLowerCase()] !== "duplicate");
    if (!real.length) {
      for (const o of orders) review.push({ kind: "duplicate_only", row: o.row, invoice: o.invoice, lead: theirs[0]?.id ?? null });
      held.add(phone);
      continue;
    }
    if (!theirs.length) {
      for (const o of real) review.push({ kind: "no_lead", row: o.row, invoice: o.invoice });
      continue;
    }
    // The orders with a product name, by product. Orders without one can't be placed by phone alone.
    const named = real.filter((o) => o.product);
    for (const o of real.filter((x) => !x.product)) review.push({ kind: "no_product", row: o.row, invoice: o.invoice, leads: theirs.map((l) => l.id) });
    if (!named.length) {
      held.add(phone);
      continue;
    }
    const best = (list: Order[]) => list.reduce((a, b) => (RANK[FILE_STATUSES[b.status.toLowerCase()] as string]! > RANK[FILE_STATUSES[a.status.toLowerCase()] as string]! ? b : a));
    const products = new Set(named.map((o) => productKey(o.product)));
    const sameProduct = theirs.filter((l) => l.product && products.has(productKey(l.product)));
    // The customer's first lead for the product takes the order; later ones are repeats.
    const lead = sameProduct[0] ?? theirs[0]!;
    const orderFor = sameProduct[0] ? named.filter((o) => productKey(o.product) === productKey(lead.product!)) : named;
    const top = best(orderFor);
    decisions.push({
      lead: lead.id,
      status: FILE_STATUSES[top.status.toLowerCase()] as Status,
      invoices: orders.map((o) => o.invoice).filter(Boolean),
      flags: sameProduct[0] ? [] : ["product_mismatch"],
    });
    touched.add(lead.id);
    for (const l of theirs) {
      if (l.id === lead.id || (lead.product && productKey(l.product ?? "") !== productKey(lead.product))) continue;
      repeats.push(l.id);
      touched.add(l.id);
    }
  }

  const inFile = new Set(file.products.map(productKey));
  const notQualified = leads
    .filter((l) => !touched.has(l.id) && notQualifiedOk(l, coverage, inFile, held, now))
    // A repeat lead of a customer with no order: only their first one is judged.
    .filter((l, _i, all) => l.phone.kind !== "ok" || all.find((x) => x.phone.kind === "ok" && x.phone.key === (l.phone as { key: string }).key)?.id === l.id)
    .map((l) => l.id);
  const inDates = leads.filter((l) => l.created_time >= coverage.from && l.created_time <= coverage.to).length;
  return { decisions, notQualified, repeats, review, askAgain: inDates > 0 && notQualified.length / inDates > 0.5 };
}

/** Not qualified only when it is safe to say the lead never ordered. */
export function notQualifiedOk(l: Lead, c: Coverage, productsInFile: Set<string>, held: Set<string>, now: Date) {
  return (
    c.full &&
    l.created_time >= c.from &&
    l.created_time <= c.to &&
    now.getTime() - new Date(l.created_time).getTime() > HOURS_48 &&
    l.phone.kind === "ok" &&
    !held.has(l.phone.key) &&
    Boolean(l.product) &&
    productsInFile.has(productKey(l.product!))
  );
}

// --- events -----------------------------------------------------------------------------

export type Sent = { status: Status | null; intake_sent: boolean; first_seen_at: string; lead_created_at: string };
export type Planned = { lead: string; event_name: Status; event_time: number; event_id: string };

const DAYS_7 = 7 * 24 * 3600_000;

/**
 * Which events a lead needs now: Intake once for a new lead, then one event per real
 * change. A lead already older than 7 days when Retexia first saw it is saved, not sent.
 * event_time is when the change was first seen; event_id makes Meta drop any repeat.
 */
export function eventsFor(lead: string, before: Sent | null, now: Status, seenAt: Date, leadCreatedAt: string, seq: number): Planned[] {
  const firstSeen = before ? new Date(before.first_seen_at) : seenAt;
  // Too old for Meta when Retexia first saw it: kept, never sent.
  if (firstSeen.getTime() - new Date(leadCreatedAt).getTime() > DAYS_7) return [];
  const t = Math.floor(seenAt.getTime() / 1000);
  const out: Planned[] = [];
  if (!before?.intake_sent) out.push({ lead, event_name: "Intake", event_time: t, event_id: `${lead}:Intake` });
  if (now !== "Intake" && now !== before?.status) out.push({ lead, event_name: now, event_time: t, event_id: `${lead}:${now}:${seq}` });
  return out;
}

/** Meta takes events up to 7 days old: an approved event older than that is not sent. */
export const sendable = (p: Planned, at = new Date()) => at.getTime() / 1000 - p.event_time <= 7 * 24 * 3600;

/** One Conversions API event for a CRM lead (lead_id kept as text: long ids must not be rounded). */
export function capiEvent(p: Planned) {
  return {
    event_name: p.event_name,
    event_time: p.event_time,
    event_id: p.event_id,
    action_source: "system_generated",
    user_data: { lead_id: p.lead },
    custom_data: { event_source: "crm", lead_event_source: "Retexia Feeder" },
  };
}
