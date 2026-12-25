const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Returns the current calendar date in India Standard Time (Asia/Kolkata) as YYYY-MM-DD.
 */
export function todayIST(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
}

/**
 * Returns YYYY-MM-DD shifted by `days` (supports negative values).
 */
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns whole calendar days difference: `b - a`.
 */
export function diffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  const msA = Date.UTC(ay, am - 1, ad);
  const msB = Date.UTC(by, bm - 1, bd);
  return Math.round((msB - msA) / 86_400_000);
}

/**
 * Formats YYYY-MM-DD as short readable label e.g. "15 Aug" or "15 Aug 2026".
 */
export function formatDateShort(dateStr: string, includeYear = false): string {
  if (!dateStr) return "—";
  const [y, m, d] = dateStr.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const base = `${d} ${months[(m - 1) % 12]}`;
  return includeYear ? `${base} ${y}` : base;
}

/**
 * Returns all YYYY-MM-DD dates in the current IST month up to today (inclusive).
 */
export function monthDaysUpToToday(today: string): string[] {
  const [y, m, d] = today.split("-").map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");
  const out: string[] = [];
  for (let day = 1; day <= d; day++) {
    out.push(`${y}-${pad(m)}-${pad(day)}`);
  }
  return out;
}

/**
 * Validates strict YYYY-MM-DD format.
 */
export function isValidDateStr(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
