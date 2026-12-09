import type { CardStatement, CreditCard } from '../types';
import { db } from './db';
import { run } from './client';

/** Stores a card, optionally refreshing the issue dates of its statements. */
export async function saveCreditCardDb(
  card: CreditCard,
  statements: CardStatement[] = [],
): Promise<void> {
  await run(() =>
    db.transaction('rw', db.creditCards, db.cardStatements, async () => {
      await db.creditCards.put(card);
      if (statements.length > 0) await db.cardStatements.bulkPut(statements);
    }),
  );
}

/** Removes a card with its statements and any encrypted vault secret. */
export async function deleteCreditCardDb(cardId: string): Promise<void> {
  await run(() =>
    db.transaction('rw', db.creditCards, db.cardStatements, db.cardSecrets, async () => {
      const statements = await db.cardStatements.where('cardId').equals(cardId).toArray();
      if (statements.length > 0) {
        await db.cardStatements.bulkDelete(statements.map((statement) => statement.id));
      }
      await db.cardSecrets.delete(cardId);
      await db.creditCards.delete(cardId);
    }),
  );
}

export async function putCardStatementDb(statement: CardStatement): Promise<void> {
  await run(() => db.cardStatements.put(statement));
}

export async function deleteCardStatementDb(statementId: string): Promise<void> {
  await run(() => db.cardStatements.delete(statementId));
}
