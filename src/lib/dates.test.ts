import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatListDate,
  isValidISODate,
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
