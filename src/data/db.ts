import Dexie, { type Table } from 'dexie';
import type {
  CardSecret,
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

export const DB_NAME = 'owemnia';
export const DB_VERSION = 2;

/**
 * The single source of truth for every record OweMnia stores locally.
 *
 * Version 2 keeps the original IOU `transactions` store untouched and adds the
 * stores needed by the finance modules. Dexie upgrades the native IndexedDB v1
 * database in place; existing records are preserved.
 */
export class OweMniaDatabase extends Dexie {
  transactions!: Table<Transaction, string>;
  iouPayments!: Table<IouPayment, string>;
  ledgerEntries!: Table<LedgerEntry, string>;
  recurringRules!: Table<RecurringRule, string>;
  rents!: Table<Rent, string>;
  rentObligations!: Table<RentObligation, string>;
  rentPayments!: Table<RentPayment, string>;
  creditCards!: Table<CreditCard, string>;
  cardStatements!: Table<CardStatement, string>;
  cardSecrets!: Table<CardSecret, string>;
  savingsGoals!: Table<SavingsGoal, string>;
  savingsEntries!: Table<SavingsEntry, string>;

  constructor(name: string = DB_NAME) {
    super(name);

    this.version(DB_VERSION).stores({
      transactions: 'id, date, status, person',
      iouPayments: 'id, transactionId, date',
      ledgerEntries:
        'id, date, type, category, recurrenceId, &linkedRentPaymentId, &[recurrenceId+occurrenceKey]',
      recurringRules: 'id, active, nextDueDate',
      rents: 'id, active',
      rentObligations: 'id, rentId, dueDate, &[rentId+periodKey]',
      rentPayments: 'id, obligationId, date',
      creditCards: 'id',
      cardStatements: 'id, cardId, dueDate, status, &[cardId+statementMonth]',
      cardSecrets: 'cardId',
      savingsGoals: 'id, targetDate',
      savingsEntries: 'id, goalId, date',
    });
  }
}

export function createDatabase(name: string = DB_NAME): OweMniaDatabase {
  return new OweMniaDatabase(name);
}

/** Shared app database. Tests create isolated databases through `createDatabase`. */
export const db = createDatabase();
