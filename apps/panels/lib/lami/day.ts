/** Today in Sri Lanka, as 2026-12-25. The calendar and "Coming up" use the shop's day, not the server's. */
export const todayInSriLanka = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
