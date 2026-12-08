import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonthsClamped,
  addMonthsToMonthKey,
  clampDayToMonth,
  daysInMonth,
  firstDayOfMonth,
  formatDate,
  formatListDate,
  formatMonth,
  isValidISODate,
  monthKeyOf,
  monthRange,
  normalizeMonthKey,
  parseISODate,
  toISODate,
  todayISO,
} from './dates';

describe('date helpers', () => {
  it('formats local dates without a UTC shift', () => {
    expect(toISODate(new Date(2026, 11, 8))).toBe('2026-12-08');
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('parses valid ISO dates as local calendar dates', () => {
    const parsed = parseISODate('2026-12-08');
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(11);
    expect(parsed?.getDate()).toBe(8);
  });

  it('accepts leap days and rejects impossible dates', () => {
    expect(isValidISODate('2024-02-29')).toBe(true);
    expect(isValidISODate('2026-02-29')).toBe(false);
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('2026-13-01')).toBe(false);
    expect(isValidISODate('08/12/2026')).toBe(false);
  });

  it('formats readable dates', () => {
    expect(formatDate('2026-12-08')).toBe('8 Dec 2026');
    expect(formatListDate('2026-12-08')).not.toBe('');
  });
});

describe('month helpers', () => {
  it('extracts and validates month keys', () => {
    expect(monthKeyOf('2026-12-08')).toBe('2026-12');
    expect(monthKeyOf('2026-02-30')).toBe('');
    expect(normalizeMonthKey('2026-12')).toBe('2026-12');
    expect(normalizeMonthKey('2026-13')).toBe('');
    expect(normalizeMonthKey('2026-1')).toBe('');
  });

  it('finds month length and clamps days', () => {
    expect(firstDayOfMonth('2026-12')).toBe('2026-12-01');
    expect(daysInMonth('2026-02')).toBe(28);
    expect(daysInMonth('2024-02')).toBe(29);
    expect(clampDayToMonth('2026-02', 31)).toBe(28);
    expect(clampDayToMonth('2026-04', 31)).toBe(30);
    expect(clampDayToMonth('2026-12', 6)).toBe(6);
  });

  it('adds days and months across boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addMonthsToMonthKey('2026-12', 1)).toBe('2027-01');
    expect(addMonthsToMonthKey('2026-01', -2)).toBe('2025-11');
    expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsClamped('2026-01-31', 2)).toBe('2026-03-31');
  });

  it('lists inclusive month ranges and caps them', () => {
    expect(monthRange('2025-11', '2026-02')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
    expect(monthRange('2026-02', '2026-01')).toEqual([]);
    expect(monthRange('2020-01', '2026-01', 3)).toEqual(['2020-01', '2020-02', '2020-03']);
  });

  it('formats month labels', () => {
    expect(formatMonth('2025-12')).toBe('December 2025');
    expect(formatMonth('2025-12', 'short')).toBe('Dec 2025');
  });
});
