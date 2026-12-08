import type { Direction, Transaction, TransactionStatus } from '../types';
import { createId } from './id';
import { cleanPersonName } from './names';
import { isValidISODate } from './dates';

export const BACKUP_APP = 'OweMnia';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  currency?: string;
  transactions: Transaction[];
}

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

export function createBackup(transactions: Transaction[], currency: string): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    currency,
    transactions: [...transactions].sort((a, b) =>
      a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date),
    ),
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

function normalizeImportedTransaction(value: unknown, index: number): Transaction {
  const label = `Transaction ${index + 1}`;
  const raw = asRecord(value, label);

  const person = cleanPersonName(asString(raw.person));
  if (!person) throw new BackupError(`${label} is missing a person's name.`);
  if (person.length > 80) throw new BackupError(`${label} has a person name that is too long.`);

  const direction = raw.direction;
  if (direction !== 'i_owe' && direction !== 'they_owe') {
    throw new BackupError(`${label} has an invalid direction.`);
  }

  const amountMinor = raw.amountMinor;
  if (
    typeof amountMinor !== 'number' ||
    !Number.isSafeInteger(amountMinor) ||
    amountMinor <= 0 ||
    amountMinor > 99_999_999_999
  ) {
    throw new BackupError(`${label} has an invalid amount.`);
  }

  const date = asString(raw.date);
  if (!isValidISODate(date)) throw new BackupError(`${label} has an invalid date.`);

  const status: TransactionStatus = raw.status === 'paid' ? 'paid' : 'pending';
  if (raw.status !== 'paid' && raw.status !== 'pending') {
    throw new BackupError(`${label} has an invalid status.`);
  }

  const createdAt = asString(raw.createdAt);
  const updatedAt = asString(raw.updatedAt);
  const now = new Date().toISOString();
  const safeCreatedAt = Number.isNaN(Date.parse(createdAt)) ? now : createdAt;
  const safeUpdatedAt = Number.isNaN(Date.parse(updatedAt)) ? safeCreatedAt : updatedAt;

  const paidAt = asString(raw.paidAt) || null;

  return {
    id: asString(raw.id).trim() || createId(),
    person,
    direction: direction as Direction,
    amountMinor,
    date,
    note: asString(raw.note).trim().slice(0, 500),
    status,
    createdAt: safeCreatedAt,
    updatedAt: safeUpdatedAt,
    paidAt:
      status === 'paid'
        ? paidAt && !Number.isNaN(Date.parse(paidAt))
          ? paidAt
          : safeUpdatedAt
        : null,
  };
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
  if (!Array.isArray(raw.transactions)) {
    throw new BackupError('This backup does not contain a transactions list.');
  }
  if (
    raw.version !== undefined &&
    (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION)
  ) {
    throw new BackupError('This backup was made by a newer version of OweMnia.');
  }
  if (raw.transactions.length > 50_000) {
    throw new BackupError('This backup is too large to import.');
  }

  const transactions = raw.transactions.map((value, index) =>
    normalizeImportedTransaction(value, index),
  );

  const ids = new Set<string>();
  for (const transaction of transactions) {
    if (ids.has(transaction.id)) {
      throw new BackupError('This backup contains duplicate transaction IDs.');
    }
    ids.add(transaction.id);
  }

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: asString(raw.exportedAt, new Date().toISOString()),
    currency: typeof raw.currency === 'string' ? raw.currency : undefined,
    transactions,
  };
}

export function backupFileName(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `owemnia-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}.json`;
}
