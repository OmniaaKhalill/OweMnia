import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { RecurringRule } from '../types';
import { db } from './db';
import { saveRecurringRuleDb, syncRecurringLedger } from './money';

function makeRule(overrides: Partial<RecurringRule> = {}): RecurringRule {
  return {
    id: 'rule-1',
    type: 'expense',
    amountMinor: 15000,
    category: 'Bills',
    paymentMethod: 'bank',
    note: 'Internet',
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-01-31',
    endDate: null,
    nextDueDate: '2026-01-31',
    lastGeneratedDate: null,
    active: true,
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: '2026-01-01T09:00:00.000Z',
    ...overrides,
  };
}

beforeEach(async () => {
  await db.open();
  await db.ledgerEntries.clear();
  await db.recurringRules.clear();
});

afterAll(async () => {
  db.close();
  await db.delete();
});

describe('recurring ledger generation', () => {
  it('materializes every due occurrence when a rule is saved', async () => {
    const { rule, entries } = await saveRecurringRuleDb(makeRule(), '2026-04-30');

    expect(entries.map((entry) => entry.date)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
    expect(entries.every((entry) => entry.source === 'recurring')).toBe(true);
    expect(entries.every((entry) => entry.recurrenceId === rule.id)).toBe(true);
    expect(entries.every((entry) => entry.occurrenceKey === entry.date)).toBe(true);
    expect(rule.nextDueDate).toBe('2026-05-31');
    expect(await db.ledgerEntries.count()).toBe(4);
  });

  it('is idempotent when synced again for the same day', async () => {
    await saveRecurringRuleDb(makeRule(), '2026-04-30');

    const first = await syncRecurringLedger('2026-04-30');
    const second = await syncRecurringLedger('2026-04-30');

    expect(first.createdEntries).toHaveLength(0);
    expect(second.createdEntries).toHaveLength(0);
    expect(await db.ledgerEntries.count()).toBe(4);
  });

  it('adds only the newly due occurrence on a later sync', async () => {
    await saveRecurringRuleDb(makeRule(), '2026-04-30');
    const sync = await syncRecurringLedger('2026-05-31');

    expect(sync.createdEntries.map((entry) => entry.date)).toEqual(['2026-05-31']);
    expect(await db.ledgerEntries.count()).toBe(5);
    expect(await db.recurringRules.get('rule-1')).toMatchObject({
      nextDueDate: '2026-06-30',
    });
  });

  it('does not generate for paused rules, and resumes without duplicates', async () => {
    await saveRecurringRuleDb(makeRule(), '2026-04-30');
    await db.recurringRules.put({ ...makeRule(), active: false, nextDueDate: '2026-05-31' });

    expect(await syncRecurringLedger('2026-06-30')).toMatchObject({ createdEntries: [] });
    expect(await db.ledgerEntries.count()).toBe(4);

    await db.recurringRules.put({ ...makeRule(), active: true, nextDueDate: '2026-05-31' });
    const sync = await syncRecurringLedger('2026-06-30');

    expect(sync.createdEntries.map((entry) => entry.date)).toEqual(['2026-05-31', '2026-06-30']);
    expect(await db.ledgerEntries.count()).toBe(6);
  });

  it('never generates past a rule end date', async () => {
    await saveRecurringRuleDb(makeRule({ endDate: '2026-03-31' }), '2026-06-30');
    expect(await db.ledgerEntries.count()).toBe(3);

    const sync = await syncRecurringLedger('2026-07-31');
    expect(sync.createdEntries).toHaveLength(0);
  });

  it('does not recreate an occurrence the user deleted', async () => {
    const { entries } = await saveRecurringRuleDb(makeRule(), '2026-04-30');
    const february = entries.find((entry) => entry.date === '2026-02-28');
    expect(february).toBeDefined();

    await db.ledgerEntries.delete(february!.id);
    const sync = await syncRecurringLedger('2026-04-30');

    expect(sync.createdEntries).toHaveLength(0);
    expect(await db.ledgerEntries.count()).toBe(3);
    expect(await db.recurringRules.get('rule-1')).toMatchObject({
      lastGeneratedDate: '2026-04-30',
    });
  });

  it('keeps a future rule idle until its first due date', async () => {
    const { rule, entries } = await saveRecurringRuleDb(
      makeRule({ startDate: '2026-08-15', nextDueDate: '2026-08-15' }),
      '2026-04-30',
    );

    expect(entries).toHaveLength(0);
    expect(rule.nextDueDate).toBe('2026-08-15');
    expect(await db.ledgerEntries.count()).toBe(0);
  });

  it('preserves manual entries and handles several rules at once', async () => {
    await db.ledgerEntries.add({
      id: 'manual-1',
      type: 'expense',
      amountMinor: 500,
      category: 'Food',
      date: '2026-04-01',
      paymentMethod: 'cash',
      note: '',
      source: 'manual',
      createdAt: '2026-04-01T09:00:00.000Z',
      updatedAt: '2026-04-01T09:00:00.000Z',
    });

    await saveRecurringRuleDb(makeRule(), '2026-04-30');
    await saveRecurringRuleDb(
      makeRule({
        id: 'rule-2',
        type: 'income',
        category: 'Salary',
        amountMinor: 800000,
        frequency: 'quarterly',
        startDate: '2026-01-01',
        nextDueDate: '2026-01-01',
      }),
      '2026-04-30',
    );

    const rows = await db.ledgerEntries.toArray();
    expect(rows.filter((entry) => entry.recurrenceId === 'rule-1')).toHaveLength(4);
    expect(rows.filter((entry) => entry.recurrenceId === 'rule-2')).toHaveLength(2);
    expect(rows.filter((entry) => entry.source === 'manual')).toHaveLength(1);
  });
});
