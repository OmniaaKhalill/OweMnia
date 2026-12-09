import { db } from './db';

export class LocalDbError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'LocalDbError';
  }
}

/** A user-fixable rule violation that must reach the form unchanged. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

let openPromise: Promise<void> | null = null;

function toLocalDbError(error: unknown): LocalDbError {
  const name = error instanceof Error ? error.name : '';

  switch (name) {
    case 'MissingAPIError':
      return new LocalDbError('This browser does not support IndexedDB.', { cause: error });
    case 'BlockedError':
      return new LocalDbError(
        'Local storage is blocked by another open tab. Close other tabs and try again.',
        { cause: error },
      );
    case 'VersionError':
      return new LocalDbError(
        'OweMnia was updated in another tab. Close other tabs and reload this page.',
        { cause: error },
      );
    case 'QuotaExceededError':
      return new LocalDbError('This device is out of storage space for OweMnia.', {
        cause: error,
      });
    case 'ConstraintError':
      return new LocalDbError('That record already exists and cannot be added twice.', {
        cause: error,
      });
    default:
      return new LocalDbError(
        'Could not open local storage. Your browser may be blocking IndexedDB.',
        { cause: error },
      );
  }
}

export async function ensureOpen(): Promise<void> {
  if (db.isOpen()) return;

  if (!openPromise) {
    openPromise = db
      .open()
      .then(() => undefined)
      .catch((error: unknown) => {
        openPromise = null;
        throw toLocalDbError(error);
      });
  }

  await openPromise;
}

/** Opens the database if needed and normalizes failures into user-facing errors. */
export async function run<T>(operation: () => Promise<T>): Promise<T> {
  await ensureOpen();
  try {
    return await operation();
  } catch (error) {
    if (error instanceof LocalDbError || error instanceof ValidationError) throw error;
    throw toLocalDbError(error);
  }
}

db.on('versionchange', () => {
  db.close();
  openPromise = null;
});
