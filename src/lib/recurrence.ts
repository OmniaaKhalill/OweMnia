import type { Frequency } from '../types';
import { addDays, addMonthsClamped, isValidISODate } from './dates';

const MONTHS_PER_PERIOD: Record<Frequency, number> = {
  weekly: 0,
  monthly: 1,
  quarterly: 3,
  yearly: 12,
};

/**
 * The date of the nth occurrence, computed from the rule's start date so that
 * month-end anchoring stays stable (31 Jan → 28 Feb → 31 Mar, never drifting to
 * the 28th forever).
 */
export function occurrenceDateForIndex(
  startDate: string,
  frequency: Frequency,
  interval: number,
  index: number,
): string {
  if (!isValidISODate(startDate)) return '';
  const step = Math.max(1, Math.trunc(interval) || 1);
  if (index <= 0) return startDate;

  if (frequency === 'weekly') {
    return addDays(startDate, 7 * step * index);
  }
  return addMonthsClamped(startDate, MONTHS_PER_PERIOD[frequency] * step * index);
}

export interface OccurrenceOptions {
  startDate: string;
  frequency: Frequency;
  interval: number;
  endDate?: string | null;
  /** Generate everything up to and including this date. */
  untilDate: string;
  /** Safety cap; prevents runaway generation on corrupt rules. */
  limit?: number;
}

/** All occurrence dates from startDate through untilDate, inclusive. */
export function occurrencesThrough({
  startDate,
  frequency,
  interval,
  endDate,
  untilDate,
  limit = 120,
}: OccurrenceOptions): string[] {
  if (!isValidISODate(startDate) || !isValidISODate(untilDate)) return [];

  const dates: string[] = [];
  for (let index = 0; index < limit; index += 1) {
    const date = occurrenceDateForIndex(startDate, frequency, interval, index);
    if (!date || date > untilDate) break;
    if (endDate && date > endDate) break;
    dates.push(date);
  }
  return dates;
}

/** The next occurrence strictly after the given date, or null when ended. */
export function nextOccurrenceAfter(
  startDate: string,
  frequency: Frequency,
  interval: number,
  afterDate: string,
  endDate?: string | null,
  limit = 400,
): string | null {
  for (let index = 0; index < limit; index += 1) {
    const date = occurrenceDateForIndex(startDate, frequency, interval, index);
    if (!date) return null;
    if (endDate && date > endDate) return null;
    if (date > afterDate) return date;
  }
  return null;
}
