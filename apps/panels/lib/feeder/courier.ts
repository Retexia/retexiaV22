/**
 * The courier file's columns. The Bulk create worker (n8n) and Lingo's order download always make
 * the standard file (name,address,tp_1,tp_2,price,qty,item_code,delivery · UTF-8 BOM · CRLF).
 * Feeder keeps it as it is; a MetaFlow customer chooses their own columns, order and headings
 * (feeder.customers.bulk_columns) and the panel rewrites the standard file into that layout.
 * Pure: the panel and the tests use it.
 */
export const STANDARD = ["name", "address", "tp_1", "tp_2", "price", "qty", "item_code", "delivery"] as const;
export type StandardField = (typeof STANDARD)[number];
export type CourierRow = Record<StandardField, string>;

/** What a column can hold, with the label shown when choosing it. */
export const SOURCES = {
  name: "Customer name",
  address: "Address",
  tp_1: "Phone number",
  tp_2: "Second phone number",
  product: "Product name",
  item_code: "Item code / SKU",
  price: "Unit price",
  qty: "Quantity",
  subtotal: "Price × quantity",
  delivery: "Delivery fee",
  total: "COD amount (price × quantity + delivery)",
  date: "Order date",
  fixed: "The same text on every row",
  blank: "Empty column",
} as const;
export type Source = keyof typeof SOURCES;
export const SOURCE_KEYS = Object.keys(SOURCES) as Source[];

export type BulkColumn = { header: string; source: Source; value?: string };

export const MAX_COLUMNS = 30;
export const DEFAULT_COLUMNS: BulkColumn[] = STANDARD.map((s) => ({ header: s, source: s }));

/** A saved layout, cleaned (bad entries dropped). null = none saved, or nothing usable: the standard file. */
export function readColumns(raw: unknown): BulkColumn[] | null {
  if (!Array.isArray(raw)) return null;
  const out: BulkColumn[] = [];
  for (const c of raw.slice(0, MAX_COLUMNS)) {
    if (!c || typeof c !== "object") continue;
    const { header, source, value } = c as Record<string, unknown>;
    const h = typeof header === "string" ? header.replace(/[\r\n\t]+/g, " ").trim().slice(0, 60) : "";
    if (!h || typeof source !== "string" || !(SOURCE_KEYS as string[]).includes(source)) continue;
    const col: BulkColumn = { header: h, source: source as Source };
    if (source === "fixed") col.value = typeof value === "string" ? value.replace(/[\r\n]+/g, " ").slice(0, 100) : "";
    out.push(col);
  }
  return out.length ? out : null;
}

/** The layout is the standard file itself (same headings, same order): nothing to rewrite. */
export const isStandard = (cols: BulkColumn[] | null) =>
  !cols || (cols.length === STANDARD.length && cols.every((c, i) => c.source === STANDARD[i] && c.header === STANDARD[i]));

/** RFC 4180 CSV → rows (BOM, quotes, "" inside quotes, CRLF / LF). */
export function parseCsv(text: string): string[][] {
  const s = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const esc = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** Rows → the courier CSV (UTF-8 BOM, CRLF, as the courier sample). */
export const toCsv = (rows: unknown[][]) => "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";

/** The standard file → its rows (by heading, so the worker may add columns later). */
export function readStandard(text: string): CourierRow[] {
  const [head, ...body] = parseCsv(text);
  if (!head) return [];
  const at = new Map(head.map((h, i) => [h.trim().toLowerCase(), i]));
  return body.map((r) => Object.fromEntries(STANDARD.map((f) => [f, String(r[at.get(f) ?? -1] ?? "").trim()])) as CourierRow);
}

/** A product of the customer's, to put its name next to the item code. */
export type CourierProduct = { product_id: number; name: string; sku: string | null };

const num = (v: string) => {
  const n = Number(String(v ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const amount = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

/**
 * The standard rows in the customer's layout. item_code is the product's SKU (or its ID): the
 * product name is found from it. date = the day the file is made (YYYY-MM-DD, Sri Lanka).
 */
export function relayout(rows: CourierRow[], cols: BulkColumn[], products: CourierProduct[], date: string): string[][] {
  const byCode = new Map<string, CourierProduct>();
  for (const p of products) {
    byCode.set(String(p.product_id), p);
    if (p.sku) byCode.set(p.sku.trim().toLowerCase(), p);
  }
  const cell = (r: CourierRow, c: BulkColumn): string => {
    switch (c.source) {
      case "product":
        return byCode.get(r.item_code.trim().toLowerCase())?.name ?? byCode.get(r.item_code.trim())?.name ?? "";
      case "subtotal":
        return r.price === "" ? "" : amount(num(r.price) * (num(r.qty) || 1));
      case "total":
        return r.price === "" && r.delivery === "" ? "" : amount(num(r.price) * (num(r.qty) || 1) + num(r.delivery));
      case "date":
        return date;
      case "fixed":
        return c.value ?? "";
      case "blank":
        return "";
      default:
        return r[c.source];
    }
  };
  return [cols.map((c) => c.header), ...rows.map((r) => cols.map((c) => cell(r, c)))];
}

/** The standard CSV text → the customer's CSV text (unchanged when the layout is the standard one). */
export function rewriteCsv(text: string, cols: BulkColumn[] | null, products: CourierProduct[], date: string): string {
  if (isStandard(cols)) return text;
  return toCsv(relayout(readStandard(text), cols!, products, date));
}

/** Today in Sri Lanka, YYYY-MM-DD. */
export const colomboDate = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
