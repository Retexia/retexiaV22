/** The same day next month (or year) in Sri Lanka, or the month's last day when there is no such day. */
export function nextBillingDate(cycle: "monthly" | "yearly", from = new Date()): Date {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(from).split("-").map(Number) as [number, number, number];
  const month = m - 1 + (cycle === "yearly" ? 12 : 1);
  const lastDay = new Date(Date.UTC(y, month + 1, 0)).getUTCDate();
  // Noon in Colombo, so it is the same day in every formatter.
  return new Date(Date.UTC(y, month, Math.min(d, lastDay), 6, 30));
}
