import type { RentalType } from "../types.js";

const DAY = 86_400_000;
const DAYS_PER_UNIT: Record<RentalType, number> = { Daily: 1, Weekly: 7, Monthly: 30 };

/** Calendar date in Bangladesh (UTC+6), as YYYY-MM-DD. */
export function today(now = Date.now()): string {
  return new Date(now + 6 * 3_600_000).toISOString().slice(0, 10);
}

export function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const t = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === value;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** Both the first and the last day count: 1 May to 3 May is three days. */
export function rentalDays(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY) + 1;
}

/** A started week or month is charged in full. */
export function quote(price: number, type: RentalType, start: string, end: string, quantity: number) {
  const days = rentalDays(start, end);
  const units = Math.ceil(days / DAYS_PER_UNIT[type]);
  return { days, units, amount: Math.round(price * units * quantity * 100) / 100 };
}

/** The most pieces in use on any single day of the period. */
export function peakUse(
  taken: { startDate: string; endDate: string; quantity: number }[],
  start: string,
  end: string,
): number {
  // Use only rises on a day when a booking starts, so those days are enough.
  const days = new Set([start, ...taken.map((b) => b.startDate).filter((d) => d > start && d <= end)]);
  let peak = 0;
  for (const day of days) {
    const used = taken.reduce((n, b) => (b.startDate <= day && b.endDate >= day ? n + b.quantity : n), 0);
    peak = Math.max(peak, used);
  }
  return peak;
}
