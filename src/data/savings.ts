import type { SavingsEntry, SavingsGoal } from '../types';
import { savingsBalance } from '../lib/finance';
import { db } from './db';
import { run, ValidationError } from './client';

export async function putSavingsGoalDb(goal: SavingsGoal): Promise<void> {
  await run(() => db.savingsGoals.put(goal));
}

/** Removes a goal together with its contribution and withdrawal history. */
export async function deleteSavingsGoalDb(goalId: string): Promise<void> {
  await run(() =>
    db.transaction('rw', db.savingsGoals, db.savingsEntries, async () => {
      const entries = await db.savingsEntries.where('goalId').equals(goalId).toArray();
      if (entries.length > 0) {
        await db.savingsEntries.bulkDelete(entries.map((entry) => entry.id));
      }
      await db.savingsGoals.delete(goalId);
    }),
  );
}

/**
 * Adds a contribution or withdrawal, refusing to withdraw more than the goal
 * holds. Savings are transfers, so no ledger entry is created here.
 */
export async function addSavingsEntryDb(entry: SavingsEntry): Promise<void> {
  await run(() =>
    db.transaction('rw', db.savingsEntries, async () => {
      if (entry.type === 'withdrawal') {
        const existing = await db.savingsEntries.where('goalId').equals(entry.goalId).toArray();
        if (entry.amountMinor > savingsBalance(existing)) {
          throw new ValidationError('A withdrawal cannot be more than the goal balance.');
        }
      }
      await db.savingsEntries.put(entry);
    }),
  );
}

/** Updates an entry, re-checking the balance while excluding its old amount. */
export async function updateSavingsEntryDb(entry: SavingsEntry): Promise<void> {
  await run(() =>
    db.transaction('rw', db.savingsEntries, async () => {
      if (entry.type === 'withdrawal') {
        const others = (
          await db.savingsEntries.where('goalId').equals(entry.goalId).toArray()
        ).filter((item) => item.id !== entry.id);
        if (entry.amountMinor > savingsBalance(others)) {
          throw new ValidationError('A withdrawal cannot be more than the goal balance.');
        }
      }
      await db.savingsEntries.put(entry);
    }),
  );
}

export async function deleteSavingsEntryDb(entryId: string): Promise<void> {
  await run(() => db.savingsEntries.delete(entryId));
}
