import type { Transaction } from '../types';

const DB_NAME = 'owemnia';
const DB_VERSION = 1;
const STORE = 'transactions';

let connection: Promise<IDBDatabase> | null = null;

export class LocalDbError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'LocalDbError';
  }
}

function openDatabase(): Promise<IDBDatabase> {
  if (connection) return connection;

  connection = new Promise<IDBDatabase>((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new LocalDbError('This browser does not support IndexedDB.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('date', 'date');
        store.createIndex('status', 'status');
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        connection = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      reject(
        new LocalDbError(
          'Could not open local storage. Your browser may be blocking IndexedDB.',
          { cause: request.error },
        ),
      );
    };

    request.onblocked = () => {
      reject(
        new LocalDbError(
          'Local storage is blocked by another open tab. Close other tabs and try again.',
        ),
      );
    };
  }).catch((error: unknown) => {
    connection = null;
    throw error;
  });

  return connection;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Local storage transaction aborted.'));
  });
}

export async function getAllTransactions(): Promise<Transaction[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE, 'readonly');
  const rows = await requestResult(tx.objectStore(STORE).getAll() as IDBRequest<Transaction[]>);
  await transactionDone(tx);
  return rows;
}

export async function putTransaction(transaction: Transaction): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).put(transaction);
  await transactionDone(tx);
}

export async function deleteTransactionFromDb(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).delete(id);
  await transactionDone(tx);
}

export async function clearTransactionsInDb(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).clear();
  await transactionDone(tx);
}

/** Writes many records atomically. */
export async function putManyTransactions(transactions: Transaction[]): Promise<void> {
  if (transactions.length === 0) return;
  const db = await openDatabase();
  const tx = db.transaction(STORE, 'readwrite');
  const store = tx.objectStore(STORE);
  for (const transaction of transactions) store.put(transaction);
  await transactionDone(tx);
}

/** Clears the store and writes the provided records in a single transaction. */
export async function replaceAllTransactionsInDb(transactions: Transaction[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE, 'readwrite');
  const store = tx.objectStore(STORE);
  store.clear();
  for (const transaction of transactions) store.put(transaction);
  await transactionDone(tx);
}
