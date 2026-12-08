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
