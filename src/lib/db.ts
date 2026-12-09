import type { Transaction } from '../types';
import { db } from '../data/db';
import { run } from '../data/client';

export { LocalDbError } from '../data/client';

export async function getAllTransactions(): Promise<Transaction[]> {
  return run(() => db.transactions.toArray());
}

export async function putTransaction(transaction: Transaction): Promise<void> {
  await run(() => db.transactions.put(transaction));
}

export async function deleteTransactionFromDb(id: string): Promise<void> {
  await run(() =>
    db.transaction('rw', db.transactions, db.iouPayments, async () => {
      await db.iouPayments.where('transactionId').equals(id).delete();
      await db.transactions.delete(id);
    }),
  );
}

export async function clearTransactionsInDb(): Promise<void> {
  await run(() => db.transactions.clear());
}

/** Writes many records atomically. */
export async function putManyTransactions(transactions: Transaction[]): Promise<void> {
  if (transactions.length === 0) return;
  await run(() => db.transactions.bulkPut(transactions));
}

/** Clears the store and writes the provided records in a single transaction. */
export async function replaceAllTransactionsInDb(transactions: Transaction[]): Promise<void> {
  await run(() =>
    db.transaction('rw', db.transactions, async () => {
      await db.transactions.clear();
      if (transactions.length > 0) await db.transactions.bulkPut(transactions);
    }),
  );
}
