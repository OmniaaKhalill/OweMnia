/** Local ISO date (YYYY-MM-DD) for a Date object — never uses UTC conversion. */
export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** Parses YYYY-MM-DD as a local date, avoiding the UTC shift of `new Date(string)`. */
export function parseISODate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2200) return null;

  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function isValidISODate(value: string): boolean {
  return parseISODate(value) !== null;
}

/** "2026-12-08" → "2026-12". Returns '' for an invalid date. */
export function monthKeyOf(value: string): string {
  return isValidISODate(value) ? value.slice(0, 7) : '';
}

/** "2026-12" → "2026-12". Returns '' for an invalid month key. */
export function normalizeMonthKey(value: string): string {
  if (!/^\d{4}-\d{2}$/.test(value)) return '';
  const month = Number(value.slice(5, 7));
  return month >= 1 && month <= 12 ? value : '';
}

export function firstDayOfMonth(monthKey: string): string {
  return normalizeMonthKey(monthKey) ? `${monthKey}-01` : '';
}

export function daysInMonth(monthKey: string): number {
  const normalized = normalizeMonthKey(monthKey);
  if (!normalized) return 0;
  const year = Number(normalized.slice(0, 4));
  const month = Number(normalized.slice(5, 7));
  return new Date(year, month, 0).getDate();
}

/** Clamps a day number to the length of the given month (31 → 28/29/30). */
export function clampDayToMonth(monthKey: string, day: number): number {
  const length = daysInMonth(monthKey);
  if (length === 0) return 1;
  return Math.min(Math.max(1, Math.trunc(day) || 1), length);
}

/** Adds a number of calendar days to a local ISO date. */
export function addDays(value: string, days: number): string {
  const date = parseISODate(value);
  if (!date) return value;
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Shifts a YYYY-MM key by whole months. */
export function addMonthsToMonthKey(monthKey: string, months: number): string {
  const normalized = normalizeMonthKey(monthKey);
  if (!normalized) return '';
  const year = Number(normalized.slice(0, 4));
  const month = Number(normalized.slice(5, 7));
  const shifted = new Date(year, month - 1 + months, 1);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Shifts a local ISO date by whole months, keeping the day of month and
 * clamping it when the target month is shorter (31 Jan + 1 month → 28/29 Feb).
 */
export function addMonthsClamped(value: string, months: number): string {
  const date = parseISODate(value);
  if (!date) return value;

  const targetKey = addMonthsToMonthKey(toISODate(date).slice(0, 7), months);
  if (!targetKey) return value;

  const day = clampDayToMonth(targetKey, date.getDate());
  return `${targetKey}-${String(day).padStart(2, '0')}`;
}

/** Inclusive list of month keys from start to end, capped to avoid runaway loops. */
export function monthRange(startKey: string, endKey: string, limit = 120): string[] {
  const start = normalizeMonthKey(startKey);
  const end = normalizeMonthKey(endKey);
  if (!start || !end || start > end) return [];

  const months: string[] = [];
  let current = start;
  while (current <= end && months.length < limit) {
    months.push(current);
    current = addMonthsToMonthKey(current, 1);
  }
  return months;
}

/** "December 2025" (long) or "Dec 2025" (short). */
export function formatMonth(
  monthKey: string,
  style: 'long' | 'short' = 'long',
  locale = 'en-GB',
): string {
  const normalized = normalizeMonthKey(monthKey);
  if (!normalized) return monthKey;

  const date = new Date(Number(normalized.slice(0, 4)), Number(normalized.slice(5, 7)) - 1, 1);
  return new Intl.DateTimeFormat(locale, { month: style, year: 'numeric' }).format(date);
}

const fullDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const shortDateFormatter = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

const longDateFormatter = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** "8 Dec 2026" */
export function formatDate(value: string): string {
  const date = parseISODate(value);
  return date ? fullDateFormatter.format(date) : value;
}

/** "Tue, 8 Dec" (adds the year only when it is not the current year). */
export function formatListDate(value: string): string {
  const date = parseISODate(value);
  if (!date) return value;

  const today = new Date();
  const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diffDays = Math.round((todayDate.getTime() - date.getTime()) / 86_400_000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';

  if (date.getFullYear() === today.getFullYear()) {
    return shortDateFormatter.format(date);
  }
  return fullDateFormatter.format(date);
}

/** "Tuesday, 8 December 2026" */
export function formatLongDate(value: string): string {
  const date = parseISODate(value);
  return date ? longDateFormatter.format(date) : value;
}

export function formatNowStamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `_${pad(date.getHours())}-${pad(date.getMinutes())}`
  );
}
