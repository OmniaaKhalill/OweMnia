import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import type { LedgerEntry, RentObligation, Transaction } from '../types';
import { createDatabase } from './db';

const legacyTransaction: Transaction = {
  id: 'legacy-1',
  person: 'Sara',
  direction: 'they_owe',
  amountMinor: 1250,
  date: '2026-11-15',
  note: 'Coffee',
  status: 'pending',
  createdAt: '2026-11-15T09:00:00.000Z',
  updatedAt: '2026-11-15T09:00:00.000Z',
  paidAt: null,
};

let databaseCounter = 0;

function uniqueName(label: string): string {
  databaseCounter += 1;
  return `owemnia-test-${label}-${databaseCounter}`;
}

/** Recreates the hand-written v1 database: one `transactions` store with two indexes. */
function createNativeV1(name: string, rows: Transaction[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('transactions', { keyPath: 'id' });
      store.createIndex('date', 'date');
      store.createIndex('status', 'status');
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const tx = database.transaction('transactions', 'readwrite');
      for (const row of rows) tx.objectStore('transactions').put(row);
      tx.oncomplete = () => {
        database.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
  });
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

describe('v1 → v2 migration', () => {
  it('opens the legacy database in place and preserves every record', async () => {
    const name = uniqueName('migration');
    await createNativeV1(name, [legacyTransaction]);

    const db = createDatabase(name);
    await db.open();

    const rows = await db.transactions.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual(legacyTransaction);

    const tableNames = db.tables.map((table) => table.name).sort();
    expect(tableNames).toEqual(
      [
        'cardSecrets',
        'cardStatements',
        'creditCards',
        'iouPayments',
        'ledgerEntries',
        'recurringRules',
        'rentObligations',
        'rentPayments',
        'rents',
        'savingsEntries',
        'savingsGoals',
        'transactions',
      ].sort(),
    );

    // The new stores accept writes alongside the upgraded legacy store.
    await db.iouPayments.add({
      id: 'pay-1',
      transactionId: legacyTransaction.id,
      amountMinor: 500,
      date: '2026-11-20',
      note: '',
      createdAt: '2026-11-20T09:00:00.000Z',
    });
    expect(await db.iouPayments.count()).toBe(1);

    db.close();
    await deleteDatabase(name);
  });
});

describe('v2 uniqueness guards', () => {
  it('allows many ledger rows without recurrence or rent links', async () => {
    const name = uniqueName('ledger');
    const db = createDatabase(name);
    await db.open();

    const base: LedgerEntry = {
      id: 'ledger-1',
      type: 'expense',
      amountMinor: 900,
      category: 'Food',
      date: '2026-12-01',
      paymentMethod: 'cash',
      note: '',
      source: 'manual',
      createdAt: '2026-12-01T09:00:00.000Z',
      updatedAt: '2026-12-01T09:00:00.000Z',
    };

    await db.ledgerEntries.bulkAdd([
      base,
      { ...base, id: 'ledger-2' },
      { ...base, id: 'ledger-3' },
    ]);
    expect(await db.ledgerEntries.count()).toBe(3);

    await db.ledgerEntries.add({
      ...base,
      id: 'ledger-rent-1',
      source: 'rent',
      linkedRentPaymentId: 'rent-payment-1',
    });
    await expect(
      db.ledgerEntries.add({
        ...base,
        id: 'ledger-rent-2',
        source: 'rent',
        linkedRentPaymentId: 'rent-payment-1',
      }),
    ).rejects.toThrow();

    await db.ledgerEntries.add({
      ...base,
      id: 'ledger-recurring-1',
      recurrenceId: 'rule-1',
      occurrenceKey: '2026-12',
    });
    await expect(
      db.ledgerEntries.add({
        ...base,
        id: 'ledger-recurring-2',
        recurrenceId: 'rule-1',
        occurrenceKey: '2026-12',
      }),
    ).rejects.toThrow();

    db.close();
    await deleteDatabase(name);
  });

  it('rejects duplicate rent periods and card statement months', async () => {
    const name = uniqueName('guards');
    const db = createDatabase(name);
    await db.open();

    const obligation: RentObligation = {
      id: 'obligation-1',
      rentId: 'rent-1',
      periodKey: '2026-12',
      dueDate: '2026-12-01',
      baseMinor: 500000,
      charges: [],
      note: '',
      createdAt: '2026-12-01T09:00:00.000Z',
      updatedAt: '2026-12-01T09:00:00.000Z',
    };

    await db.rentObligations.add(obligation);
    await expect(
      db.rentObligations.add({ ...obligation, id: 'obligation-2' }),
    ).rejects.toThrow();

    const statement = {
      id: 'statement-1',
      cardId: 'card-1',
      statementMonth: '2026-11',
      closingBalanceMinor: 250000,
      issueDate: '2026-12-06',
      dueDate: '2026-12-27',
      status: 'unpaid' as const,
      paidDate: null,
      note: '',
      createdAt: '2026-12-06T09:00:00.000Z',
      updatedAt: '2026-12-06T09:00:00.000Z',
    };

    await db.cardStatements.add(statement);
    await expect(
      db.cardStatements.add({ ...statement, id: 'statement-2' }),
    ).rejects.toThrow();

    db.close();
    await deleteDatabase(name);
  });
});
