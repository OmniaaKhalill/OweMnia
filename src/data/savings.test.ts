import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { SavingsEntry, SavingsGoal } from '../types';
import { db } from './db';
import {
  addSavingsEntryDb,
  deleteSavingsEntryDb,
  deleteSavingsGoalDb,
  putSavingsGoalDb,
  updateSavingsEntryDb,
} from './savings';

function makeGoal(overrides: Partial<SavingsGoal> = {}): SavingsGoal {
  return {
    id: 'goal-1',
    name: 'Emergency fund',
    description: '',
    targetMinor: 500000,
    targetDate: null,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    ...overrides,
  };
}

function makeEntry(overrides: Partial<SavingsEntry> = {}): SavingsEntry {
  return {
    id: 'entry-1',
    goalId: 'goal-1',
    type: 'contribution',
    amountMinor: 100000,
    date: '2026-12-01',
    note: '',
    createdAt: '2026-12-01T09:00:00.000Z',
    ...overrides,
  };
}

beforeEach(async () => {
  await db.open();
  await db.savingsGoals.clear();
  await db.savingsEntries.clear();
});

afterAll(async () => {
  db.close();
  await db.delete();
});

describe('savings storage', () => {
  it('stores goals and entries by goal', async () => {
    await putSavingsGoalDb(makeGoal());
    await addSavingsEntryDb(makeEntry());
    await addSavingsEntryDb(makeEntry({ id: 'entry-2', goalId: 'goal-2' }));

    expect(await db.savingsGoals.count()).toBe(1);
    expect(await db.savingsEntries.where('goalId').equals('goal-1').count()).toBe(1);
    expect(await db.savingsEntries.where('goalId').equals('goal-2').count()).toBe(1);
  });

  it('allows contributions and withdrawals within the balance', async () => {
    await putSavingsGoalDb(makeGoal());
    await addSavingsEntryDb(makeEntry({ amountMinor: 100000 }));
    await addSavingsEntryDb(
      makeEntry({
        id: 'entry-2',
        type: 'withdrawal',
        amountMinor: 40000,
        date: '2026-12-02',
      }),
    );

    const entries = await db.savingsEntries.toArray();
    expect(entries.reduce((sum, entry) => sum + (entry.type === 'contribution' ? entry.amountMinor : -entry.amountMinor), 0)).toBe(60000);
  });

  it('refuses to withdraw more than the goal holds', async () => {
    await addSavingsEntryDb(makeEntry({ amountMinor: 5000 }));

    await expect(
      addSavingsEntryDb(
        makeEntry({ id: 'entry-2', type: 'withdrawal', amountMinor: 5001 }),
      ),
    ).rejects.toThrow(/cannot be more/i);
  });

  it('re-checks the balance when a withdrawal is edited', async () => {
    await addSavingsEntryDb(makeEntry({ amountMinor: 10000 }));
    await addSavingsEntryDb(
      makeEntry({ id: 'entry-2', type: 'withdrawal', amountMinor: 4000 }),
    );

    await expect(
      updateSavingsEntryDb(
        makeEntry({ id: 'entry-2', type: 'withdrawal', amountMinor: 12000 }),
      ),
    ).rejects.toThrow(/cannot be more/i);

    await updateSavingsEntryDb(
      makeEntry({ id: 'entry-2', type: 'withdrawal', amountMinor: 10000 }),
    );
    expect(await db.savingsEntries.get('entry-2')).toMatchObject({ amountMinor: 10000 });
  });

  it('excludes the edited entry from the balance check', async () => {
    await addSavingsEntryDb(makeEntry({ amountMinor: 10000 }));
    await addSavingsEntryDb(
      makeEntry({ id: 'entry-2', type: 'withdrawal', amountMinor: 6000 }),
    );
    await addSavingsEntryDb(
      makeEntry({ id: 'entry-3', type: 'withdrawal', amountMinor: 4000 }),
    );

    await updateSavingsEntryDb(
      makeEntry({
        id: 'entry-3',
        type: 'withdrawal',
        amountMinor: 4000,
        note: 'Edited note',
      }),
    );

    expect(await db.savingsEntries.get('entry-3')).toMatchObject({
      type: 'withdrawal',
      amountMinor: 4000,
      note: 'Edited note',
    });
  });

  it('deletes a single entry without touching the goal', async () => {
    await putSavingsGoalDb(makeGoal());
    await addSavingsEntryDb(makeEntry());

    await deleteSavingsEntryDb('entry-1');

    expect(await db.savingsEntries.count()).toBe(0);
    expect(await db.savingsGoals.count()).toBe(1);
  });

  it('cascades a goal delete to its entries only', async () => {
    await putSavingsGoalDb(makeGoal());
    await putSavingsGoalDb(makeGoal({ id: 'goal-2', name: 'Travel' }));
    await addSavingsEntryDb(makeEntry());
    await addSavingsEntryDb(makeEntry({ id: 'entry-2', goalId: 'goal-2' }));

    await deleteSavingsGoalDb('goal-1');

    expect(await db.savingsGoals.get('goal-1')).toBeUndefined();
    expect(await db.savingsGoals.get('goal-2')).toBeDefined();
    expect(await db.savingsEntries.get('entry-1')).toBeUndefined();
    expect(await db.savingsEntries.get('entry-2')).toBeDefined();
  });
});
