import type { LedgerEntry, RecurringRule } from '../types';
import { db } from './db';
import { run } from './client';
import { createId } from '../lib/id';
import { todayISO } from '../lib/dates';
import { nextOccurrenceAfter, occurrencesThrough } from '../lib/recurrence';

const OCCURRENCE_LIMIT = 600;

export async function putLedgerEntryDb(entry: LedgerEntry): Promise<void> {
  await run(() => db.ledgerEntries.put(entry));
}

export async function deleteLedgerEntryDb(id: string): Promise<void> {
  await run(() => db.ledgerEntries.delete(id));
}

export async function putRecurringRuleDb(rule: RecurringRule): Promise<void> {
  await run(() => db.recurringRules.put(rule));
}

export async function deleteRecurringRuleDb(id: string): Promise<void> {
  await run(() => db.recurringRules.delete(id));
}

function ruleOccurrenceDates(rule: RecurringRule, untilDate: string): string[] {
  return occurrencesThrough({
    startDate: rule.startDate,
    frequency: rule.frequency,
    interval: rule.interval,
    endDate: rule.endDate,
    untilDate,
    limit: OCCURRENCE_LIMIT,
  });
}

function nextDateForRule(rule: RecurringRule, afterDate: string): string | null {
  return nextOccurrenceAfter(
    rule.startDate,
    rule.frequency,
    rule.interval,
    afterDate,
    rule.endDate,
    OCCURRENCE_LIMIT,
  );
}

function makeRecurringEntry(rule: RecurringRule, date: string, now: string): LedgerEntry {
  return {
    id: createId(),
    type: rule.type,
    amountMinor: rule.amountMinor,
    category: rule.category,
    date,
    paymentMethod: rule.paymentMethod,
    note: rule.note,
    source: 'recurring',
    recurrenceId: rule.id,
    occurrenceKey: date,
    createdAt: now,
    updatedAt: now,
  };
}

export interface RecurringSyncResult {
  createdEntries: LedgerEntry[];
  updatedRules: RecurringRule[];
}

/**
 * Creates the ledger entries of every active recurring rule that are due on or
 * before `today`. Safe to call on every load: the unique
 * `[recurrenceId+occurrenceKey]` index and the in-transaction check both stop
 * duplicates, so a slow start or a reload can never double-charge a period.
 */
export async function syncRecurringLedger(today = todayISO()): Promise<RecurringSyncResult> {
  return run(() =>
    db.transaction('rw', db.ledgerEntries, db.recurringRules, async () => {
      const activeRules = (await db.recurringRules.toArray()).filter((rule) => rule.active);
      if (activeRules.length === 0) return { createdEntries: [], updatedRules: [] };

      const existing = await db.ledgerEntries
        .where('recurrenceId')
        .anyOf(activeRules.map((rule) => rule.id))
        .toArray();
      const seen = new Set(
        existing.map((entry) => `${entry.recurrenceId}\u0000${entry.occurrenceKey}`),
      );

      const now = new Date().toISOString();
      const createdEntries: LedgerEntry[] = [];
      const updatedRules: RecurringRule[] = [];

      for (const rule of activeRules) {
        const dates = ruleOccurrenceDates(rule, today);
        const floor = rule.lastGeneratedDate ?? null;
        let addedForRule = false;

        for (const date of dates) {
          if (floor && date <= floor) continue;
          const key = `${rule.id}\u0000${date}`;
          if (seen.has(key)) continue;
          seen.add(key);
          createdEntries.push(makeRecurringEntry(rule, date, now));
          addedForRule = true;
        }

        const latestDue = dates.at(-1) ?? null;
        const lastGeneratedDate =
          latestDue && (!floor || latestDue > floor) ? latestDue : floor;
        const next = nextDateForRule(rule, today) ?? rule.endDate ?? latestDue ?? rule.startDate;
        if (
          addedForRule ||
          next !== rule.nextDueDate ||
          lastGeneratedDate !== (rule.lastGeneratedDate ?? null)
        ) {
          updatedRules.push({
            ...rule,
            nextDueDate: next,
            lastGeneratedDate,
            updatedAt: now,
          });
        }
      }

      if (createdEntries.length > 0) await db.ledgerEntries.bulkAdd(createdEntries);
      if (updatedRules.length > 0) await db.recurringRules.bulkPut(updatedRules);

      return { createdEntries, updatedRules };
    }),
  );
}

export interface SavedRecurringRule {
  rule: RecurringRule;
  entries: LedgerEntry[];
}

/** Stores a new rule and materializes every occurrence that is already due. */
export async function saveRecurringRuleDb(
  rule: RecurringRule,
  today = todayISO(),
): Promise<SavedRecurringRule> {
  return run(() =>
    db.transaction('rw', db.ledgerEntries, db.recurringRules, async () => {
      const dates = ruleOccurrenceDates(rule, today);
      const now = new Date().toISOString();
      const entries = dates.map((date) => makeRecurringEntry(rule, date, now));
      const lastGeneratedDate = dates.at(-1) ?? null;
      const nextDueDate =
        nextDateForRule(rule, today) ?? rule.endDate ?? lastGeneratedDate ?? rule.startDate;
      const saved: RecurringRule = {
        ...rule,
        nextDueDate,
        lastGeneratedDate,
        updatedAt: now,
      };

      await db.recurringRules.put(saved);
      if (entries.length > 0) await db.ledgerEntries.bulkAdd(entries);

      return { rule: saved, entries };
    }),
  );
}
