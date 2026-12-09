import type { CardSecret } from '../types';
import { db } from './db';
import { run } from './client';

/** Reads the encrypted secret directly; it is never part of global app state. */
export async function getCardSecretDb(cardId: string): Promise<CardSecret | undefined> {
  return run(() => db.cardSecrets.get(cardId));
}

export async function putCardSecretDb(secret: CardSecret): Promise<void> {
  await run(() => db.cardSecrets.put(secret));
}

export async function deleteCardSecretDb(cardId: string): Promise<void> {
  await run(() => db.cardSecrets.delete(cardId));
}
