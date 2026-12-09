import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { CardSecret } from '../types';
import { db } from './db';
import { deleteCardSecretDb, getCardSecretDb, putCardSecretDb } from './vault';

function makeSecret(overrides: Partial<CardSecret> = {}): CardSecret {
  return {
    cardId: 'card-1',
    ciphertext: 'cipher',
    iv: 'iv',
    salt: 'salt',
    iterations: 600_000,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    ...overrides,
  };
}

beforeEach(async () => {
  await db.open();
  await db.cardSecrets.clear();
});

afterAll(async () => {
  db.close();
  await db.delete();
});

describe('card secret storage', () => {
  it('stores exactly one encrypted secret per card', async () => {
    await putCardSecretDb(makeSecret());
    await putCardSecretDb(makeSecret({ ciphertext: 'replacement' }));

    expect(await getCardSecretDb('card-1')).toMatchObject({ ciphertext: 'replacement' });
    expect(await db.cardSecrets.count()).toBe(1);
  });

  it('scopes secrets by card id', async () => {
    await putCardSecretDb(makeSecret());
    await putCardSecretDb(makeSecret({ cardId: 'card-2', ciphertext: 'other' }));

    expect(await getCardSecretDb('card-1')).toMatchObject({ ciphertext: 'cipher' });
    expect(await getCardSecretDb('card-2')).toMatchObject({ ciphertext: 'other' });
  });

  it('deletes only the requested secret', async () => {
    await putCardSecretDb(makeSecret());
    await putCardSecretDb(makeSecret({ cardId: 'card-2' }));

    await deleteCardSecretDb('card-1');

    expect(await getCardSecretDb('card-1')).toBeUndefined();
    expect(await getCardSecretDb('card-2')).toBeDefined();
  });
});
