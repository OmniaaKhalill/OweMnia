export type Direction = 'i_owe' | 'they_owe';
export type TransactionStatus = 'pending' | 'paid';

export interface Transaction {
  id: string;
  /** Display name exactly as entered. */
  person: string;
  direction: Direction;
  /** Integer minor units (e.g. cents/piastres) to avoid floating point errors. */
  amountMinor: number;
  /** The day the expense happened, local calendar date: YYYY-MM-DD. */
  date: string;
  note: string;
  status: TransactionStatus;
  /** ISO timestamps, kept for stable sorting and history. */
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
}

export interface TransactionInput {
  person: string;
  direction: Direction;
  amountMinor: number;
  date: string;
  note: string;
  status: TransactionStatus;
}

/** A partial or full repayment recorded against an IOU transaction. */
export interface IouPayment {
  id: string;
  transactionId: string;
  amountMinor: number;
  /** Local calendar date: YYYY-MM-DD. */
  date: string;
  note: string;
  createdAt: string;
}

export interface IouPaymentInput {
  amountMinor: number;
  date: string;
  note: string;
}

export type LedgerType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'card' | 'bank' | 'wallet' | 'other';
/** Manual entries were typed in by the user; rent entries mirror a rent payment. */
export type LedgerSource = 'manual' | 'rent' | 'recurring';

/** An income or expense record. */
export interface LedgerEntry {
  id: string;
  type: LedgerType;
  amountMinor: number;
  category: string;
  /** Local calendar date: YYYY-MM-DD. */
  date: string;
  paymentMethod: PaymentMethod;
  note: string;
  source: LedgerSource;
  /** Set only for entries materialized from a recurring rule. */
  recurrenceId?: string;
  /** Set only for recurring entries; unique together with recurrenceId. */
  occurrenceKey?: string;
  /** Set only for entries created by a rent payment. */
  linkedRentPaymentId?: string;
  createdAt: string;
  updatedAt: string;
}

export type Frequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface RecurringRule {
  id: string;
  type: LedgerType;
  amountMinor: number;
  category: string;
  paymentMethod: PaymentMethod;
  note: string;
  frequency: Frequency;
  /** 1 = every period, 2 = every other period, etc. */
  interval: number;
  startDate: string;
  endDate: string | null;
  nextDueDate: string;
  /**
   * Latest occurrence date already materialized (or deliberately skipped).
   * Prevents a deleted occurrence from being recreated on the next sync.
   */
  lastGeneratedDate: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RecurringRuleInput = {
  type: LedgerType;
  amountMinor: number;
  category: string;
  paymentMethod: PaymentMethod;
  note: string;
  frequency: Frequency;
  interval: number;
  startDate: string;
  endDate: string | null;
};

export type LedgerEntryInput = {
  type: LedgerType;
  amountMinor: number;
  category: string;
  date: string;
  paymentMethod: PaymentMethod;
  note: string;
};

export interface Rent {
  id: string;
  name: string;
  amountMinor: number;
  frequency: Frequency;
  /** Monthly due day (1-31), clamped to the month length. Null for non-monthly. */
  dueDay: number | null;
  startDate: string;
  endDate: string | null;
  active: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface RentCharge {
  label: string;
  amountMinor: number;
}

export interface RentObligation {
  id: string;
  rentId: string;
  /** Stable identifier of the covered period, unique per rent. */
  periodKey: string;
  dueDate: string;
  /** Snapshot of the rent amount when the obligation was generated. */
  baseMinor: number;
  charges: RentCharge[];
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface RentPayment {
  id: string;
  obligationId: string;
  amountMinor: number;
  date: string;
  note: string;
  /** Optional so payments imported from older data still render as cash. */
  paymentMethod?: PaymentMethod;
  createdAt: string;
}

export interface RentInput {
  name: string;
  amountMinor: number;
  frequency: Frequency;
  dueDay: number | null;
  startDate: string;
  endDate: string | null;
  active: boolean;
  notes: string;
}

export interface RentPaymentInput {
  amountMinor: number;
  date: string;
  note: string;
  paymentMethod: PaymentMethod;
}

export interface RentObligationInput {
  charges: RentCharge[];
  note: string;
}

export interface CreditCard {
  id: string;
  name: string;
  bank: string;
  /** Statement closing day of the month, 1-31, clamped to month length. */
  closingDay: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreditCardInput {
  name: string;
  bank: string;
  closingDay: number;
}

export type CardStatementStatus = 'unpaid' | 'paid';

export interface CardStatementInput {
  /** Covered month, YYYY-MM. */
  statementMonth: string;
  closingBalanceMinor: number;
  note: string;
}

export interface CardStatement {
  id: string;
  cardId: string;
  /** Month the balance covers, YYYY-MM (e.g. 2025-12). */
  statementMonth: string;
  closingBalanceMinor: number;
  /** Statement issue date: closing day of the following month. */
  issueDate: string;
  /** Payment due date: first day of statementMonth + 56 days. */
  dueDate: string;
  status: CardStatementStatus;
  paidDate: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
}

/** Encrypted card number. The PIN and derived key are never stored. */
export interface CardSecret {
  cardId: string;
  /** Base64 AES-GCM ciphertext. */
  ciphertext: string;
  /** Base64 12-byte IV. */
  iv: string;
  /** Base64 PBKDF2 salt. */
  salt: string;
  iterations: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  description: string;
  targetMinor: number;
  targetDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoalInput {
  name: string;
  description: string;
  targetMinor: number;
  targetDate: string | null;
}

export type SavingsEntryType = 'contribution' | 'withdrawal';

export interface SavingsEntry {
  id: string;
  goalId: string;
  type: SavingsEntryType;
  amountMinor: number;
  date: string;
  note: string;
  createdAt: string;
}

export interface SavingsEntryInput {
  type: SavingsEntryType;
  amountMinor: number;
  date: string;
  note: string;
}
