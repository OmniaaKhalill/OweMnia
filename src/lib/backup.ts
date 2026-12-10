import type {
  CardStatement,
  CreditCard,
  Direction,
  Frequency,
  IouPayment,
  LedgerEntry,
  LedgerSource,
  LedgerType,
  PaymentMethod,
  RecurringRule,
  Rent,
  RentCharge,
  RentObligation,
  RentPayment,
  SavingsEntry,
  SavingsEntryType,
  SavingsGoal,
  Transaction,
  TransactionStatus,
} from '../types';
import { createId } from './id';
import { cleanPersonName } from './names';
import { isValidISODate } from './dates';

export const BACKUP_APP = 'OweMnia';
export const BACKUP_VERSION = 2;

/** Every record family included in a backup. Card numbers are never included. */
export interface BackupData {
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

export interface BackupFile extends BackupData {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  currency?: string;
}

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

const MAX_RECORDS = 50_000;

function sortByDateThenCreated<T extends { date: string; createdAt: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date),
  );
}

export function createBackup(data: BackupData, currency: string): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    currency,
    transactions: [...data.transactions].sort((a, b) =>
      a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date),
    ),
    iouPayments: sortByDateThenCreated(data.iouPayments),
    ledgerEntries: sortByDateThenCreated(data.ledgerEntries),
    recurringRules: [...data.recurringRules].sort((a, b) => a.startDate.localeCompare(b.startDate)),
    rents: [...data.rents].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    rentObligations: [...data.rentObligations].sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    rentPayments: sortByDateThenCreated(data.rentPayments),
    creditCards: [...data.creditCards].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    cardStatements: [...data.cardStatements].sort((a, b) =>
      a.statementMonth.localeCompare(b.statementMonth),
    ),
    savingsGoals: [...data.savingsGoals].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    savingsEntries: sortByDateThenCreated(data.savingsEntries),
  };
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BackupError(`${label} is not a valid object.`);
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asArray(value: unknown, label: string): unknown[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new BackupError(`${label} is not a valid list.`);
  if (value.length > MAX_RECORDS) throw new BackupError(`${label} contains too many records.`);
  return value;
}

function asDate(value: unknown, label: string): string {
  const date = asString(value);
  if (!isValidISODate(date)) throw new BackupError(`${label} has an invalid date.`);
  return date;
}

function asMonth(value: unknown, label: string): string {
  const month = asString(value);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new BackupError(`${label} has an invalid month.`);
  }
  return month;
}

function asMoney(value: unknown, label: string, allowZero = false): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    (!allowZero && value === 0) ||
    value > 99_999_999_999
  ) {
    throw new BackupError(`${label} has an invalid amount.`);
  }
  return value;
}

function asTimestamp(value: unknown, fallback: string): string {
  const raw = asString(value);
  return raw && !Number.isNaN(Date.parse(raw)) ? raw : fallback;
}

function asId(value: unknown): string {
  return asString(value).trim() || createId();
}

function asEnum<T extends string>(
  value: unknown,
  values: readonly T[],
  label: string,
  fallback?: T,
  field?: string,
): T {
  if (typeof value === 'string' && (values as readonly string[]).includes(value)) {
    return value as T;
  }
  if (fallback !== undefined) return fallback;
  throw new BackupError(`${label} has an invalid ${field ?? 'value'}.`);
}

const DIRECTIONS = ['i_owe', 'they_owe'] as const;
const STATUSES = ['pending', 'paid'] as const;
const LEDGER_TYPES = ['income', 'expense'] as const;
const LEDGER_SOURCES = ['manual', 'rent', 'recurring'] as const;
const PAYMENT_METHODS = ['cash', 'card', 'bank', 'wallet', 'other'] as const;
const FREQUENCIES = ['weekly', 'monthly', 'quarterly', 'yearly'] as const;
const SAVINGS_TYPES = ['contribution', 'withdrawal'] as const;

function normalizeImportedTransaction(value: unknown, index: number): Transaction {
  const label = `Transaction ${index + 1}`;
  const raw = asRecord(value, label);

  const person = cleanPersonName(asString(raw.person));
  if (!person) throw new BackupError(`${label} is missing a person's name.`);
  if (person.length > 80) throw new BackupError(`${label} has a person name that is too long.`);

  const direction = asEnum(raw.direction, DIRECTIONS, label, undefined, 'direction');
  const amountMinor = asMoney(raw.amountMinor, label);
  const date = asDate(raw.date, label);
  const status = asEnum(raw.status, STATUSES, label, undefined, 'status') as TransactionStatus;

  const now = new Date().toISOString();
  const createdAt = asTimestamp(raw.createdAt, now);
  const updatedAt = asTimestamp(raw.updatedAt, createdAt);
  const paidAt = asString(raw.paidAt) || null;

  return {
    id: asId(raw.id),
    person,
    direction: direction as Direction,
    amountMinor,
    date,
    note: asString(raw.note).trim().slice(0, 500),
    status,
    createdAt,
    updatedAt,
    paidAt:
      status === 'paid'
        ? paidAt && !Number.isNaN(Date.parse(paidAt))
          ? paidAt
          : updatedAt
        : null,
  };
}

function normalizeIouPayment(value: unknown, index: number): IouPayment {
  const label = `Repayment ${index + 1}`;
  const raw = asRecord(value, label);
  const transactionId = asString(raw.transactionId).trim();
  if (!transactionId) throw new BackupError(`${label} is missing its IOU.`);

  return {
    id: asId(raw.id),
    transactionId,
    amountMinor: asMoney(raw.amountMinor, label),
    date: asDate(raw.date, label),
    note: asString(raw.note).trim().slice(0, 500),
    createdAt: asTimestamp(raw.createdAt, new Date().toISOString()),
  };
}

function normalizeLedgerEntry(value: unknown, index: number): LedgerEntry {
  const label = `Money entry ${index + 1}`;
  const raw = asRecord(value, label);
  const category = asString(raw.category).replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!category) throw new BackupError(`${label} is missing a category.`);
  const now = new Date().toISOString();
  const createdAt = asTimestamp(raw.createdAt, now);

  return {
    id: asId(raw.id),
    type: asEnum(raw.type, LEDGER_TYPES, label) as LedgerType,
    amountMinor: asMoney(raw.amountMinor, label),
    category,
    date: asDate(raw.date, label),
    paymentMethod: asEnum(raw.paymentMethod, PAYMENT_METHODS, label, 'other') as PaymentMethod,
    note: asString(raw.note).trim().slice(0, 500),
    source: asEnum(raw.source, LEDGER_SOURCES, label, 'manual') as LedgerSource,
    recurrenceId: asString(raw.recurrenceId).trim() || undefined,
    occurrenceKey: asString(raw.occurrenceKey).trim() || undefined,
    linkedRentPaymentId: asString(raw.linkedRentPaymentId).trim() || undefined,
    createdAt,
    updatedAt: asTimestamp(raw.updatedAt, createdAt),
  };
}

function normalizeRecurringRule(value: unknown, index: number): RecurringRule {
  const label = `Recurring rule ${index + 1}`;
  const raw = asRecord(value, label);
  const category = asString(raw.category).replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!category) throw new BackupError(`${label} is missing a category.`);
  const now = new Date().toISOString();
  const createdAt = asTimestamp(raw.createdAt, now);
  const interval =
    typeof raw.interval === 'number' && Number.isSafeInteger(raw.interval)
      ? Math.max(1, Math.min(24, raw.interval))
      : 1;

  return {
    id: asId(raw.id),
    type: asEnum(raw.type, LEDGER_TYPES, label) as LedgerType,
    amountMinor: asMoney(raw.amountMinor, label),
    category,
    paymentMethod: asEnum(raw.paymentMethod, PAYMENT_METHODS, label, 'other') as PaymentMethod,
    note: asString(raw.note).trim().slice(0, 500),
    frequency: asEnum(raw.frequency, FREQUENCIES, label) as Frequency,
    interval,
    startDate: asDate(raw.startDate, label),
    endDate: asString(raw.endDate) ? asDate(raw.endDate, label) : null,
    nextDueDate: asDate(raw.nextDueDate, label),
    lastGeneratedDate: asString(raw.lastGeneratedDate)
      ? asDate(raw.lastGeneratedDate, label)
      : null,
    active: raw.active !== false,
    createdAt,
    updatedAt: asTimestamp(raw.updatedAt, createdAt),
  };
}

function normalizeRent(value: unknown, index: number): Rent {
  const label = `Rent ${index + 1}`;
  const raw = asRecord(value, label);
  const name = asString(raw.name).replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!name) throw new BackupError(`${label} is missing a name.`);
  const dueDay =
    typeof raw.dueDay === 'number' && Number.isFinite(raw.dueDay)
      ? Math.max(1, Math.min(31, Math.trunc(raw.dueDay)))
      : null;
  const now = new Date().toISOString();
  const createdAt = asTimestamp(raw.createdAt, now);

  return {
    id: asId(raw.id),
    name,
    amountMinor: asMoney(raw.amountMinor, label),
    frequency: asEnum(raw.frequency, FREQUENCIES, label) as Frequency,
    dueDay,
    startDate: asDate(raw.startDate, label),
    endDate: asString(raw.endDate) ? asDate(raw.endDate, label) : null,
    active: raw.active !== false,
    notes: asString(raw.notes).trim().slice(0, 1000),
    createdAt,
    updatedAt: asTimestamp(raw.updatedAt, createdAt),
  };
}

function normalizeCharge(value: unknown, label: string): RentCharge {
  const raw = asRecord(value, label);
  return {
    label: asString(raw.label).replace(/\s+/g, ' ').trim().slice(0, 60),
    amountMinor: asMoney(raw.amountMinor, label),
  };
}

function normalizeRentObligation(value: unknown, index: number): RentObligation {
  const label = `Rent period ${index + 1}`;
  const raw = asRecord(value, label);
  const rentId = asString(raw.rentId).trim();
  const periodKey = asString(raw.periodKey).trim();
  if (!rentId || !periodKey) throw new BackupError(`${label} is missing its rent period.`);
  const now = new Date().toISOString();
  const createdAt = asTimestamp(raw.createdAt, now);

  return {
    id: asId(raw.id),
    rentId,
    periodKey,
    dueDate: asDate(raw.dueDate, label),
    baseMinor: asMoney(raw.baseMinor, label, true),
    charges: asArray(raw.charges, `${label} charges`).map((charge, chargeIndex) =>
      normalizeCharge(charge, `${label} charge ${chargeIndex + 1}`),
    ),
    note: asString(raw.note).trim().slice(0, 500),
    createdAt,
    updatedAt: asTimestamp(raw.updatedAt, createdAt),
  };
}

function normalizeRentPayment(value: unknown, index: number): RentPayment {
  const label = `Rent payment ${index + 1}`;
  const raw = asRecord(value, label);
  const obligationId = asString(raw.obligationId).trim();
  if (!obligationId) throw new BackupError(`${label} is missing its rent period.`);

  return {
    id: asId(raw.id),
    obligationId,
    amountMinor: asMoney(raw.amountMinor, label),
    date: asDate(raw.date, label),
    note: asString(raw.note).trim().slice(0, 500),
    paymentMethod: raw.paymentMethod === undefined
      ? undefined
      : (asEnum(raw.paymentMethod, PAYMENT_METHODS, label, 'other') as PaymentMethod),
    createdAt: asTimestamp(raw.createdAt, new Date().toISOString()),
  };
}

function normalizeCreditCard(value: unknown, index: number): CreditCard {
  const label = `Card ${index + 1}`;
  const raw = asRecord(value, label);
  const name = asString(raw.name).replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!name) throw new BackupError(`${label} is missing a name.`);
  const now = new Date().toISOString();
  const createdAt = asTimestamp(raw.createdAt, now);
  const closingDay =
    typeof raw.closingDay === 'number' && Number.isFinite(raw.closingDay)
      ? Math.max(1, Math.min(31, Math.trunc(raw.closingDay)))
      : 6;

  return {
    id: asId(raw.id),
    name,
    bank: asString(raw.bank).replace(/\s+/g, ' ').trim().slice(0, 80),
    closingDay,
    createdAt,
    updatedAt: asTimestamp(raw.updatedAt, createdAt),
  };
}

function normalizeCardStatement(value: unknown, index: number): CardStatement {
  const label = `Card statement ${index + 1}`;
  const raw = asRecord(value, label);
  const cardId = asString(raw.cardId).trim();
  if (!cardId) throw new BackupError(`${label} is missing its card.`);
  const now = new Date().toISOString();
  const createdAt = asTimestamp(raw.createdAt, now);

  return {
    id: asId(raw.id),
    cardId,
    statementMonth: asMonth(raw.statementMonth, label),
    closingBalanceMinor: asMoney(raw.closingBalanceMinor, label, true),
    issueDate: asDate(raw.issueDate, label),
    dueDate: asDate(raw.dueDate, label),
    status: raw.status === 'paid' ? 'paid' : 'unpaid',
    paidDate: asString(raw.paidDate) ? asDate(raw.paidDate, label) : null,
    note: asString(raw.note).trim().slice(0, 500),
    createdAt,
    updatedAt: asTimestamp(raw.updatedAt, createdAt),
  };
}

function normalizeSavingsGoal(value: unknown, index: number): SavingsGoal {
  const label = `Savings goal ${index + 1}`;
  const raw = asRecord(value, label);
  const name = asString(raw.name).replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!name) throw new BackupError(`${label} is missing a name.`);
  const now = new Date().toISOString();
  const createdAt = asTimestamp(raw.createdAt, now);

  return {
    id: asId(raw.id),
    name,
    description: asString(raw.description).trim().slice(0, 500),
    targetMinor: asMoney(raw.targetMinor, label),
    targetDate: asString(raw.targetDate) ? asDate(raw.targetDate, label) : null,
    createdAt,
    updatedAt: asTimestamp(raw.updatedAt, createdAt),
  };
}

function normalizeSavingsEntry(value: unknown, index: number): SavingsEntry {
  const label = `Savings entry ${index + 1}`;
  const raw = asRecord(value, label);
  const goalId = asString(raw.goalId).trim();
  if (!goalId) throw new BackupError(`${label} is missing its goal.`);

  return {
    id: asId(raw.id),
    goalId,
    type: asEnum(raw.type, SAVINGS_TYPES, label) as SavingsEntryType,
    amountMinor: asMoney(raw.amountMinor, label),
    date: asDate(raw.date, label),
    note: asString(raw.note).trim().slice(0, 500),
    createdAt: asTimestamp(raw.createdAt, new Date().toISOString()),
  };
}

function assertUnique<T extends { id: string }>(rows: T[], label: string): void {
  const ids = new Set<string>();
  for (const row of rows) {
    if (ids.has(row.id)) {
      throw new BackupError(`This backup contains duplicate ${label} IDs.`);
    }
    ids.add(row.id);
  }
}

/** Strictly validates a backup file before touching the local database. */
export function parseBackupJSON(text: string): BackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError('That file is not valid JSON.');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new BackupError('That file is not an OweMnia backup.');
  }

  const raw = parsed as Record<string, unknown>;

  if (raw.app !== undefined && raw.app !== BACKUP_APP) {
    throw new BackupError('That JSON file was not exported from OweMnia.');
  }

  const version =
    raw.version === undefined
      ? 1
      : typeof raw.version === 'number' && Number.isSafeInteger(raw.version)
        ? raw.version
        : NaN;
  if (!Number.isSafeInteger(version) || version < 1) {
    throw new BackupError('This backup has an invalid version.');
  }
  if (version > BACKUP_VERSION) {
    throw new BackupError('This backup was made by a newer version of OweMnia.');
  }

  if (!Array.isArray(raw.transactions)) {
    throw new BackupError('This backup does not contain a transactions list.');
  }

  const transactions = raw.transactions.map((value, index) =>
    normalizeImportedTransaction(value, index),
  );
  const iouPayments = asArray(raw.iouPayments, 'Repayments').map((value, index) =>
    normalizeIouPayment(value, index),
  );
  const ledgerEntries = asArray(raw.ledgerEntries, 'Money entries').map((value, index) =>
    normalizeLedgerEntry(value, index),
  );
  const recurringRules = asArray(raw.recurringRules, 'Recurring rules').map((value, index) =>
    normalizeRecurringRule(value, index),
  );
  const rents = asArray(raw.rents, 'Rents').map((value, index) =>
    normalizeRent(value, index),
  );
  const rentObligations = asArray(raw.rentObligations, 'Rent periods').map((value, index) =>
    normalizeRentObligation(value, index),
  );
  const rentPayments = asArray(raw.rentPayments, 'Rent payments').map((value, index) =>
    normalizeRentPayment(value, index),
  );
  const creditCards = asArray(raw.creditCards, 'Cards').map((value, index) =>
    normalizeCreditCard(value, index),
  );
  const cardStatements = asArray(raw.cardStatements, 'Card statements').map((value, index) =>
    normalizeCardStatement(value, index),
  );
  const savingsGoals = asArray(raw.savingsGoals, 'Savings goals').map((value, index) =>
    normalizeSavingsGoal(value, index),
  );
  const savingsEntries = asArray(raw.savingsEntries, 'Savings entries').map((value, index) =>
    normalizeSavingsEntry(value, index),
  );

  assertUnique(transactions, 'transaction');
  assertUnique(iouPayments, 'repayment');
  assertUnique(ledgerEntries, 'money entry');
  assertUnique(recurringRules, 'recurring rule');
  assertUnique(rents, 'rent');
  assertUnique(rentObligations, 'rent period');
  assertUnique(rentPayments, 'rent payment');
  assertUnique(creditCards, 'card');
  assertUnique(cardStatements, 'card statement');
  assertUnique(savingsGoals, 'savings goal');
  assertUnique(savingsEntries, 'savings entry');

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: asTimestamp(raw.exportedAt, new Date().toISOString()),
    currency: typeof raw.currency === 'string' ? raw.currency : undefined,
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

export function backupCounts(backup: BackupData): number {
  return (
    backup.transactions.length +
    backup.iouPayments.length +
    backup.ledgerEntries.length +
    backup.recurringRules.length +
    backup.rents.length +
    backup.rentObligations.length +
    backup.rentPayments.length +
    backup.creditCards.length +
    backup.cardStatements.length +
    backup.savingsGoals.length +
    backup.savingsEntries.length
  );
}

export function backupFileName(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `owemnia-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}.json`;
}
