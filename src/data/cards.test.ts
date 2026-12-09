import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { CardSecret, CardStatement, CreditCard } from '../types';
import { db } from './db';
import {
  deleteCardStatementDb,
  deleteCreditCardDb,
  putCardStatementDb,
  saveCreditCardDb,
} from './cards';

function makeCard(overrides: Partial<CreditCard> = {}): CreditCard {
  return {
    id: 'card-1',
    name: 'Visa',
    bank: 'Bank',
    closingDay: 6,
    createdAt: '2026-01-10T09:00:00.000Z',
    updatedAt: '2026-01-10T09:00:00.000Z',
    ...overrides,
  };
}

function makeStatement(month: string, overrides: Partial<CardStatement> = {}): CardStatement {
  return {
    id: `statement-${month}`,
    cardId: 'card-1',
    statementMonth: month,
    closingBalanceMinor: 125000,
    issueDate: '2026-01-06',
    dueDate: '2026-01-26',
    status: 'unpaid',
    paidDate: null,
    note: '',
    createdAt: '2026-01-06T09:00:00.000Z',
    updatedAt: '2026-01-06T09:00:00.000Z',
    ...overrides,
  };
}

beforeEach(async () => {
  await db.open();
  await db.creditCards.clear();
  await db.cardStatements.clear();
  await db.cardSecrets.clear();
});

afterAll(async () => {
  db.close();
  await db.delete();
});

describe('credit card storage', () => {
  it('stores one statement per card and month', async () => {
    await saveCreditCardDb(makeCard());
    await putCardStatementDb(makeStatement('2026-01'));

    expect(await db.cardStatements.count()).toBe(1);
    await expect(
      putCardStatementDb(makeStatement('2026-01', { id: 'statement-copy' })),
    ).rejects.toThrow(/already exists/i);
  });

  it('allows the same month on two different cards', async () => {
    await saveCreditCardDb(makeCard());
    await saveCreditCardDb(makeCard({ id: 'card-2', name: 'Mastercard' }));

    await putCardStatementDb(makeStatement('2026-01'));
    await putCardStatementDb(makeStatement('2026-01', { id: 'statement-2', cardId: 'card-2' }));

    expect(await db.cardStatements.count()).toBe(2);
  });

  it('updates existing issue dates when the closing day changes', async () => {
    await saveCreditCardDb(makeCard());
    await putCardStatementDb(makeStatement('2026-01'));

    await saveCreditCardDb(makeCard({ closingDay: 28 }), [
      makeStatement('2026-01', { issueDate: '2026-02-28' }),
    ]);

    expect(await db.cardStatements.get('statement-2026-01')).toMatchObject({
      issueDate: '2026-02-28',
    });
  });

  it('deletes a statement without touching the card', async () => {
    await saveCreditCardDb(makeCard());
    await putCardStatementDb(makeStatement('2026-01'));
    await deleteCardStatementDb('statement-2026-01');

    expect(await db.cardStatements.count()).toBe(0);
    expect(await db.creditCards.count()).toBe(1);
  });

  it('cascades a card delete to statements and vault secrets', async () => {
    const secret: CardSecret = {
      cardId: 'card-1',
      ciphertext: 'cipher',
      iv: 'iv',
      salt: 'salt',
      iterations: 1000,
      createdAt: '2026-01-01T09:00:00.000Z',
      updatedAt: '2026-01-01T09:00:00.000Z',
    };
    await saveCreditCardDb(makeCard());
    await putCardStatementDb(makeStatement('2026-01'));
    await db.cardSecrets.put(secret);
    await saveCreditCardDb(makeCard({ id: 'card-2', name: 'Other' }));
    await putCardStatementDb(makeStatement('2026-01', { id: 'statement-2', cardId: 'card-2' }));

    await deleteCreditCardDb('card-1');

    expect(await db.creditCards.get('card-1')).toBeUndefined();
    expect(await db.creditCards.get('card-2')).toBeDefined();
    expect(await db.cardStatements.get('statement-2026-01')).toBeUndefined();
    expect(await db.cardStatements.get('statement-2')).toBeDefined();
    expect(await db.cardSecrets.get('card-1')).toBeUndefined();
  });
});
