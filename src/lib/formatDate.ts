/**
 * British date formats for every date a student sees.
 * One place, so no page falls back to the browser's (often US) default.
 */
type DateInput = string | number | Date | null | undefined;

const toDate = (value: DateInput): Date | null => {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const LONG = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });
const DAY_MONTH = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const TIME = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });

/** 14 Mar 2026 */
export function formatDate(value: DateInput): string {
  const date = toDate(value);
  return date ? SHORT.format(date) : "";
}

/** 14 March 2026 */
export function formatLongDate(value: DateInput): string {
  const date = toDate(value);
  return date ? LONG.format(date) : "";
}

/** 14 Mar */
export function formatDayMonth(value: DateInput): string {
  const date = toDate(value);
  return date ? DAY_MONTH.format(date) : "";
}

/** 14 Mar 2026, 15:04 */
export function formatDateTime(value: DateInput): string {
  const date = toDate(value);
  return date ? `${SHORT.format(date)}, ${TIME.format(date)}` : "";
}
