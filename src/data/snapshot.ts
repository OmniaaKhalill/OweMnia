import type {
  CardStatement,
  CreditCard,
  IouPayment,
  LedgerEntry,
  RecurringRule,
  Rent,
  RentObligation,
  RentPayment,
  SavingsEntry,
  SavingsGoal,
  Transaction,
} from '../types';
import { db } from './db';
import { run } from './client';

export interface ImportSummary {
  added: number;
  skipped: number;
}

/** Everything the UI needs to render the finance app. Card secrets are excluded. */
export interface AppData {
  transactions: Transaction[];
  iouPayments: IouPayment[];
  ledgerEntries: LedgerEntry[];
  recurringRules: RecurringRule[];
  rents: Rent[];
  rentObligations: RentObligation[];
  rentPayments: RentPayment[];
  creditCards: CreditCard[];
  cardStatements: CardStatement[];
  savingsGoals: SavingsGoal[];
  savingsEntries: SavingsEntry[];
}

export async function loadAllData(): Promise<AppData> {
  const [
    transactions,
    iouPayments,
    ledgerEntries,
    recurringRules,
    rents,
    rentObligations,
    rentPayments,
    creditCards,
    cardStatements,
    savingsGoals,
    savingsEntries,
  ] = await run(() =>
    Promise.all([
      db.transactions.toArray(),
      db.iouPayments.toArray(),
      db.ledgerEntries.toArray(),
      db.recurringRules.toArray(),
      db.rents.toArray(),
      db.rentObligations.toArray(),
      db.rentPayments.toArray(),
      db.creditCards.toArray(),
      db.cardStatements.toArray(),
      db.savingsGoals.toArray(),
      db.savingsEntries.toArray(),
    ]),
  );

  return {
    transactions,
    iouPayments,
    ledgerEntries,
    recurringRules,
    rents,
    rentObligations,
    rentPayments,
    creditCards,
    cardStatements,
    savingsGoals,
    savingsEntries,
  };
}

/**
 * Erases every record on this device. Card secrets are included so the
 * "erase everything" promise holds, even though the vault is not loaded here.
 */
export async function clearAllData(): Promise<void> {
  await run(() =>
    db.transaction('rw', db.tables, async () => {
      await Promise.all(db.tables.map((table) => table.clear()));
    }),
  );
}

function idSet(rows: { id: string }[]): Set<string> {
  return new Set(rows.map((row) => row.id));
}

function pairKey(first: string, second: string): string {
  return `${first}\u0000${second}`;
}

/**
 * Adds records whose IDs (and natural keys) are not already stored.
 * Rows sharing a unique index with existing data are skipped instead of
 * aborting the whole import.
 */
function takeNew<T extends { id: string }>(
  rows: T[],
  ids: Set<string>,
  usedNaturalKeys: Set<string>,
  naturalKey?: (row: T) => string | null,
): T[] {
  const accepted: T[] = [];
  for (const row of rows) {
    const natural = naturalKey ? naturalKey(row) : null;
    if (ids.has(row.id) || (natural !== null && usedNaturalKeys.has(natural))) continue;
    ids.add(row.id);
    if (natural !== null) usedNaturalKeys.add(natural);
    accepted.push(row);
  }
  return accepted;
}

async function addIfAny<T>(table: { bulkAdd: (rows: T[]) => Promise<unknown> }, rows: T[]) {
  if (rows.length > 0) await table.bulkAdd(rows);
}

/** Merges a backup into the current data without overwriting existing records. */
export async function mergeAllData(imported: AppData): Promise<ImportSummary> {
  return run(() =>
    db.transaction(
      'rw',
      [
        db.transactions,
        db.iouPayments,
        db.ledgerEntries,
        db.recurringRules,
        db.rents,
        db.rentObligations,
        db.rentPayments,
        db.creditCards,
        db.cardStatements,
        db.savingsGoals,
        db.savingsEntries,
      ],
      async () => {
        const [
          transactions,
          iouPayments,
          ledgerEntries,
          recurringRules,
          rents,
          rentObligations,
          rentPayments,
          creditCards,
          cardStatements,
          savingsGoals,
          savingsEntries,
        ] = await Promise.all([
          db.transactions.toArray(),
          db.iouPayments.toArray(),
          db.ledgerEntries.toArray(),
          db.recurringRules.toArray(),
          db.rents.toArray(),
          db.rentObligations.toArray(),
          db.rentPayments.toArray(),
          db.creditCards.toArray(),
          db.cardStatements.toArray(),
          db.savingsGoals.toArray(),
          db.savingsEntries.toArray(),
        ]);

        const transactionIds = idSet(transactions);
        const paymentIds = idSet(iouPayments);
        const ledgerIds = idSet(ledgerEntries);
        const ruleIds = idSet(recurringRules);
        const rentIds = idSet(rents);
        const obligationIds = idSet(rentObligations);
        const rentPaymentIds = idSet(rentPayments);
        const cardIds = idSet(creditCards);
        const statementIds = idSet(cardStatements);
        const goalIds = idSet(savingsGoals);
        const savingsIds = idSet(savingsEntries);

        const usedLedgerKeys = new Set<string>();
        for (const entry of ledgerEntries) {
          if (entry.linkedRentPaymentId) {
            usedLedgerKeys.add(`link:${entry.linkedRentPaymentId}`);
          }
          if (entry.recurrenceId && entry.occurrenceKey) {
            usedLedgerKeys.add(`occ:${pairKey(entry.recurrenceId, entry.occurrenceKey)}`);
          }
        }

        const newTransactions = takeNew(imported.transactions, transactionIds, new Set());
        const newPayments = takeNew(imported.iouPayments, paymentIds, new Set());
        const newLedger = takeNew(
          imported.ledgerEntries,
          ledgerIds,
          usedLedgerKeys,
          (entry) =>
            entry.linkedRentPaymentId
              ? `link:${entry.linkedRentPaymentId}`
              : entry.recurrenceId && entry.occurrenceKey
                ? `occ:${pairKey(entry.recurrenceId, entry.occurrenceKey)}`
                : null,
        );
        const newRules = takeNew(imported.recurringRules, ruleIds, new Set());
        const newRents = takeNew(imported.rents, rentIds, new Set());
        const newObligations = takeNew(
          imported.rentObligations,
          obligationIds,
          new Set(rentObligations.map((row) => pairKey(row.rentId, row.periodKey))),
          (row) => pairKey(row.rentId, row.periodKey),
        );
        const newRentPayments = takeNew(imported.rentPayments, rentPaymentIds, new Set());
        const newCards = takeNew(imported.creditCards, cardIds, new Set());
        const newStatements = takeNew(
          imported.cardStatements,
          statementIds,
          new Set(cardStatements.map((row) => pairKey(row.cardId, row.statementMonth))),
          (row) => pairKey(row.cardId, row.statementMonth),
        );
        const newGoals = takeNew(imported.savingsGoals, goalIds, new Set());
        const newSavings = takeNew(imported.savingsEntries, savingsIds, new Set());

        await addIfAny(db.transactions, newTransactions);
        await addIfAny(db.iouPayments, newPayments);
        await addIfAny(db.ledgerEntries, newLedger);
        await addIfAny(db.recurringRules, newRules);
        await addIfAny(db.rents, newRents);
        await addIfAny(db.rentObligations, newObligations);
        await addIfAny(db.rentPayments, newRentPayments);
        await addIfAny(db.creditCards, newCards);
        await addIfAny(db.cardStatements, newStatements);
        await addIfAny(db.savingsGoals, newGoals);
        await addIfAny(db.savingsEntries, newSavings);

        const total =
          imported.transactions.length +
          imported.iouPayments.length +
          imported.ledgerEntries.length +
          imported.recurringRules.length +
          imported.rents.length +
          imported.rentObligations.length +
          imported.rentPayments.length +
          imported.creditCards.length +
          imported.cardStatements.length +
          imported.savingsGoals.length +
          imported.savingsEntries.length;

        const added =
          newTransactions.length +
          newPayments.length +
          newLedger.length +
          newRules.length +
          newRents.length +
          newObligations.length +
          newRentPayments.length +
          newCards.length +
          newStatements.length +
          newGoals.length +
          newSavings.length;

        return { added, skipped: total - added };
      },
    ),
  );
}

/**
 * Replaces every record with the backup contents in one transaction.
 * Card secrets are erased because backups never contain card numbers;
 * keeping a secret attached to a restored card would be misleading.
 */
export async function replaceAllData(data: AppData): Promise<void> {
  await run(() =>
    db.transaction('rw', db.tables, async () => {
      await Promise.all(db.tables.map((table) => table.clear()));
      await addIfAny(db.transactions, data.transactions);
      await addIfAny(db.iouPayments, data.iouPayments);
      await addIfAny(db.ledgerEntries, data.ledgerEntries);
      await addIfAny(db.recurringRules, data.recurringRules);
      await addIfAny(db.rents, data.rents);
      await addIfAny(db.rentObligations, data.rentObligations);
      await addIfAny(db.rentPayments, data.rentPayments);
      await addIfAny(db.creditCards, data.creditCards);
      await addIfAny(db.cardStatements, data.cardStatements);
      await addIfAny(db.savingsGoals, data.savingsGoals);
      await addIfAny(db.savingsEntries, data.savingsEntries);
    }),
  );
}
