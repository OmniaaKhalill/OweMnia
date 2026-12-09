import type { LedgerEntry, Rent } from '../types';
import {
  addDays,
  addMonthsToMonthKey,
  clampDayToMonth,
  isValidISODate,
  monthKeyOf,
} from './dates';

/** One covered period of a rent, before it is stored as an obligation. */
export interface RentPeriod {
  /** Stable key, unique per rent: month key, quarter, year or ISO date for weekly. */
  periodKey: string;
  /** First day of the covered period. */
  periodStart: string;
  dueDate: string;
}

const MONTHS_PER_PERIOD: Record<Rent['frequency'], number> = {
  weekly: 0,
  monthly: 1,
  quarterly: 3,
  yearly: 12,
};

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function dueDayFor(rent: Rent): number {
  if (rent.dueDay !== null) return rent.dueDay;
  const day = Number(rent.startDate.slice(8, 10));
  return Number.isFinite(day) && day >= 1 ? day : 1;
}

/** Monthly periods are identified by month, quarterly by quarter, yearly by year. */
function periodKeyFor(frequency: Rent['frequency'], monthKey: string): string {
  if (frequency === 'yearly') return monthKey.slice(0, 4);
  if (frequency === 'quarterly') {
    const quarter = Math.floor((Number(monthKey.slice(5, 7)) - 1) / 3) + 1;
    return `${monthKey.slice(0, 4)}-Q${quarter}`;
  }
  return monthKey;
}

/**
 * Every rent period that has started on or before `throughDate`.
 *
 * Monthly, quarterly and yearly periods include the current period even when
 * its due day is still in the future, so a tenant can record an early payment.
 * Weekly periods start on their due date.
 *
 * The period key depends only on the covered period (never on the due day), so
 * changing the due day or amount later can never create a duplicate period.
 */
export function rentPeriods(rent: Rent, throughDate: string, limit = 600): RentPeriod[] {
  if (!isValidISODate(rent.startDate) || !isValidISODate(throughDate)) return [];

  const endDate = rent.endDate && isValidISODate(rent.endDate) ? rent.endDate : null;
  const periods: RentPeriod[] = [];

  if (rent.frequency === 'weekly') {
    for (let index = 0; index < limit; index += 1) {
      const date = addDays(rent.startDate, 7 * index);
      if (endDate && date > endDate) break;
      if (date > throughDate) break;
      periods.push({ periodKey: date, periodStart: date, dueDate: date });
    }
    return periods;
  }

  const startMonth = monthKeyOf(rent.startDate);
  if (!startMonth) return [];

  const step = MONTHS_PER_PERIOD[rent.frequency];
  const dueDay = dueDayFor(rent);

  for (let index = 0; index < limit; index += 1) {
    const monthKey = addMonthsToMonthKey(startMonth, step * index);
    if (!monthKey) break;

    const periodStart = `${monthKey}-01`;
    if (endDate && periodStart > endDate) break;
    if (periodStart > throughDate) break;

    periods.push({
      periodKey: periodKeyFor(rent.frequency, monthKey),
      periodStart,
      dueDate: `${monthKey}-${pad2(clampDayToMonth(monthKey, dueDay))}`,
    });
  }

  return periods;
}

/**
 * True when a manually entered "Rent" expense exists in the same month as a
 * rent payment. The linked rent expense is excluded, so it never warns itself.
 */
export function hasManualRentOverlap(entries: LedgerEntry[], date: string): boolean {
  const month = monthKeyOf(date);
  if (!month) return false;

  return entries.some(
    (entry) =>
      entry.type === 'expense' &&
      entry.source !== 'rent' &&
      entry.category.trim().toLocaleLowerCase() === 'rent' &&
      entry.date.startsWith(`${month}-`),
  );
}
