/** A file Excel opens correctly: Sinhala kept, phone numbers not rounded, and no cell can act as a formula. */
export function csv(head: string[], rows: (string | number)[][]): Response {
  const cell = (v: string | number) => { const s = String(v).replace(/\r?\n/g, " "); return `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  const body = `\uFEFF${[head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}`;
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="lami-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}
/** +94 77 123 4567 → 0771234567 */
export const localPhone = (p: string) => p.replace(/[^\d+]/g, "").replace(/^(\+?94)(?=\d{9}$)/, "0");
