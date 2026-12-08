import type { Table } from 'dexie';
import { db } from './db';
import { run } from './client';

export interface Repository<T> {
  list: () => Promise<T[]>;
  put: (record: T) => Promise<void>;
  bulkPut: (records: T[]) => Promise<void>;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
}

/**
 * Small typed wrapper around a Dexie table.
 *
 * The repository layer keeps every write wrapped by the shared open/error
 * handling so callers never have to think about browser storage failures.
 * Uniqueness is enforced by the schema's unique indexes, not by the UI.
 */
export function createRepository<T extends { id: string }>(table: Table<T, string>): Repository<T> {
  return {
    list: () => run(() => table.toArray()),
    put: async (record) => {
      await run(() => table.put(record));
    },
    bulkPut: async (records) => {
      if (records.length === 0) return;
      await run(() => table.bulkPut(records));
    },
    remove: async (id) => {
      await run(() => table.delete(id));
    },
    clear: async () => {
      await run(() => table.clear());
    },
  };
}

/**
 * Repositories for each local store. Card secrets deliberately have no
 * repository here: the vault reads and writes them only while the card screen
 * is unlocked, so they never become long-lived app state.
 */
export const repos = {
  transactions: createRepository(db.transactions),
  iouPayments: createRepository(db.iouPayments),
  ledgerEntries: createRepository(db.ledgerEntries),
  recurringRules: createRepository(db.recurringRules),
  rents: createRepository(db.rents),
  rentObligations: createRepository(db.rentObligations),
  rentPayments: createRepository(db.rentPayments),
  creditCards: createRepository(db.creditCards),
  cardStatements: createRepository(db.cardStatements),
  savingsGoals: createRepository(db.savingsGoals),
  savingsEntries: createRepository(db.savingsEntries),
};
