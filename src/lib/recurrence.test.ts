import { describe, expect, it } from 'vitest';
import { nextOccurrenceAfter, occurrenceDateForIndex, occurrencesThrough } from './recurrence';

describe('recurring occurrences', () => {
  it('keeps month-end anchoring instead of drifting', () => {
    expect(occurrenceDateForIndex('2026-01-31', 'monthly', 1, 0)).toBe('2026-01-31');
    expect(occurrenceDateForIndex('2026-01-31', 'monthly', 1, 1)).toBe('2026-02-28');
    expect(occurrenceDateForIndex('2026-01-31', 'monthly', 1, 2)).toBe('2026-03-31');
    expect(occurrenceDateForIndex('2026-01-31', 'monthly', 1, 3)).toBe('2026-04-30');
  });

  it('supports weekly, quarterly and yearly cycles', () => {
    expect(occurrenceDateForIndex('2026-12-01', 'weekly', 1, 3)).toBe('2026-12-22');
    expect(occurrenceDateForIndex('2026-01-31', 'quarterly', 1, 1)).toBe('2026-04-30');
    expect(occurrenceDateForIndex('2026-01-31', 'yearly', 1, 1)).toBe('2027-01-31');
  });

  it('returns to the leap day when the target year has one', () => {
    expect(occurrenceDateForIndex('2024-02-29', 'yearly', 1, 1)).toBe('2025-02-28');
    expect(occurrenceDateForIndex('2024-02-29', 'yearly', 1, 4)).toBe('2028-02-29');
  });

  it('applies the interval multiplier', () => {
    expect(occurrenceDateForIndex('2026-01-15', 'monthly', 3, 1)).toBe('2026-04-15');
    expect(occurrenceDateForIndex('2026-01-15', 'weekly', 2, 2)).toBe('2026-02-12');
  });
});

describe('occurrencesThrough', () => {
  it('lists every occurrence up to the cut-off, inclusive', () => {
    expect(
      occurrencesThrough({
        startDate: '2026-01-31',
        frequency: 'monthly',
        interval: 1,
        untilDate: '2026-04-30',
      }),
    ).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  });

  it('stops at the end date', () => {
    expect(
      occurrencesThrough({
        startDate: '2026-12-01',
        frequency: 'weekly',
        interval: 1,
        endDate: '2026-12-15',
        untilDate: '2027-01-01',
      }),
    ).toEqual(['2026-12-01', '2026-12-08', '2026-12-15']);
  });
});

describe('nextOccurrenceAfter', () => {
  it('finds the next date strictly after the given day', () => {
    expect(nextOccurrenceAfter('2026-01-31', 'monthly', 1, '2026-02-28')).toBe('2026-03-31');
    expect(nextOccurrenceAfter('2026-01-31', 'monthly', 1, '2026-02-27')).toBe('2026-02-28');
  });

  it('returns null once the rule has ended', () => {
    expect(nextOccurrenceAfter('2026-01-31', 'monthly', 1, '2026-06-01', '2026-03-31')).toBeNull();
  });
});
