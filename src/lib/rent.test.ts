import { describe, expect, it } from 'vitest';
import type { LedgerEntry, Rent } from '../types';
import { hasManualRentOverlap, rentPeriods } from './rent';

function makeRent(overrides: Partial<Rent> = {}): Rent {
  return {
    id: 'rent-1',
    name: 'Flat',
    amountMinor: 500000,
    frequency: 'monthly',
    dueDay: 31,
    startDate: '2026-01-31',
    endDate: null,
    active: true,
    notes: '',
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: '2026-01-01T09:00:00.000Z',
    ...overrides,
  };
}

function makeEntry(overrides: Partial<LedgerEntry> = {}): LedgerEntry {
  return {
    id: 'entry-1',
    type: 'expense',
    amountMinor: 500000,
    category: 'Rent',
    date: '2026-12-05',
    paymentMethod: 'cash',
    note: '',
    source: 'manual',
    createdAt: '2026-12-05T09:00:00.000Z',
    updatedAt: '2026-12-05T09:00:00.000Z',
    ...overrides,
  };
}

describe('rent periods', () => {
  it('generates every started month and clamps the due day', () => {
    const periods = rentPeriods(makeRent(), '2026-12-09');

    expect(periods.map((period) => period.periodKey)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(periods[0].dueDate).toBe('2026-01-31');
    expect(periods[1].dueDate).toBe('2026-02-28');
    expect(periods[3].dueDate).toBe('2026-04-30');
    // The current month is available before its due day, so early payments work.
    expect(periods.at(-1)?.dueDate).toBe('2026-12-31');
  });

  it('uses a distinct key for each quarter and each year', () => {
    const quarterly = rentPeriods(
      makeRent({ frequency: 'quarterly', startDate: '2026-02-15', dueDay: 15 }),
      '2026-12-31',
    );
    expect(quarterly.map((period) => period.periodKey)).toEqual([
      '2026-Q1',
      '2026-Q2',
      '2026-Q3',
      '2026-Q4',
    ]);
    expect(quarterly.map((period) => period.dueDate)).toEqual([
      '2026-02-15',
      '2026-05-15',
      '2026-08-15',
      '2026-11-15',
    ]);

    const yearly = rentPeriods(
      makeRent({ frequency: 'yearly', startDate: '2024-06-10', dueDay: 10 }),
      '2026-12-31',
    );
    expect(yearly.map((period) => period.periodKey)).toEqual(['2024', '2025', '2026']);
    expect(yearly.at(-1)?.dueDate).toBe('2026-06-10');
  });

  it('walks weekly periods from the start date', () => {
    const periods = rentPeriods(
      makeRent({ frequency: 'weekly', dueDay: null, startDate: '2026-11-02' }),
      '2026-11-20',
    );
    expect(periods.map((period) => period.dueDate)).toEqual([
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
    ]);
    expect(periods[1].periodKey).toBe('2026-11-09');
  });

  it('stops at the end date and stays empty for a future start', () => {
    const ended = rentPeriods(makeRent({ endDate: '2026-03-15' }), '2026-12-31');
    expect(ended.map((period) => period.periodKey)).toEqual(['2026-01', '2026-02', '2026-03']);

    const future = rentPeriods(
      makeRent({ startDate: '2027-01-15', dueDay: 15 }),
      '2026-12-09',
    );
    expect(future).toHaveLength(0);
  });
});

describe('manual rent overlap', () => {
  it('finds a manual Rent expense in the same month only', () => {
    const entries = [makeEntry()];
    expect(hasManualRentOverlap(entries, '2026-12-25')).toBe(true);
    expect(hasManualRentOverlap(entries, '2026-11-25')).toBe(false);
  });

  it('ignores the linked rent expense and other categories', () => {
    const linked = makeEntry({ source: 'rent', linkedRentPaymentId: 'payment-1' });
    const other = makeEntry({ category: 'Bills', id: 'entry-2' });
    expect(hasManualRentOverlap([linked, other], '2026-12-25')).toBe(false);
  });

  it('ignores income and other months', () => {
    const income = makeEntry({ type: 'income' });
    const old = makeEntry({ id: 'entry-2', date: '2025-12-05' });
    expect(hasManualRentOverlap([income, old], '2026-12-25')).toBe(false);
  });
});
