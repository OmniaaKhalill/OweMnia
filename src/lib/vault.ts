import type { CardSecret } from '../types';

/** The vault PIN is always exactly four digits. */
export const VAULT_PIN_LENGTH = 4;

/** PBKDF2-SHA256 work factor. New secrets are always written with this value. */
export const VAULT_ITERATIONS = 600_000;

/** A derived key is only kept in memory for this long after the last activity. */
export const VAULT_AUTO_LOCK_MS = 30_000;

const SALT_BYTES = 16;
const IV_BYTES = 12;
const MIN_ITERATIONS = 100_000;
const MIN_CARD_DIGITS = 12;
const MAX_CARD_DIGITS = 19;

export class VaultError extends Error {
  readonly code: 'invalid-pin' | 'invalid-number' | 'wrong-pin' | 'corrupt' | 'unsupported';

  constructor(code: VaultError['code'], message: string) {
    super(message);
    this.name = 'VaultError';
    this.code = code;
  }
}

export function isValidVaultPin(pin: string): boolean {
  return new RegExp(`^\\d{${VAULT_PIN_LENGTH}}$`).test(pin);
}

/**
 * Strips spaces and dashes from a typed or pasted card number.
 * Returns null when anything else is present or the length is implausible.
 */
export function normalizeCardNumber(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  if (digits.length < MIN_CARD_DIGITS || digits.length > MAX_CARD_DIGITS) return null;
  return digits;
}

/** Groups a card number in fours for display, e.g. 1234 5678 9012 3456. */
export function groupCardNumber(cardNumber: string): string {
  return cardNumber.replace(/(.{4})/g, '$1 ').trim();
}

/** Display form of a stored number. Never shows anything until unlocked. */
export function maskCardNumber(cardNumber: string | null): string {
  if (!cardNumber) return '•••• •••• •••• ••••';
  const lastFour = cardNumber.slice(-4);
  return `•••• •••• •••• ${lastFour}`;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return globalThis.btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = globalThis.atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function subtle(): SubtleCrypto {
  const implementation = globalThis.crypto?.subtle;
  if (!implementation) {
    throw new VaultError(
      'unsupported',
      'This browser cannot encrypt card numbers. The rest of OweMnia still works.',
    );
  }
  return implementation;
}

async function deriveVaultKey(
  pin: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  const implementation = subtle();
  const material = await implementation.importKey(
    'raw',
    new TextEncoder().encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  );

  return implementation.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export interface VaultCiphertext {
  ciphertext: string;
  iv: string;
  salt: string;
  iterations: number;
}

/**
 * Encrypts a card number with a fresh 16-byte salt and 12-byte IV.
 * The PIN and derived key are never returned or stored.
 */
export async function encryptCardNumber(
  cardNumber: string,
  pin: string,
  iterations = VAULT_ITERATIONS,
): Promise<VaultCiphertext> {
  if (!isValidVaultPin(pin)) {
    throw new VaultError('invalid-pin', 'The PIN must be exactly four digits.');
  }
  const normalized = normalizeCardNumber(cardNumber);
  if (!normalized) {
    throw new VaultError(
      'invalid-number',
      `Enter a card number with ${MIN_CARD_DIGITS} to ${MAX_CARD_DIGITS} digits.`,
    );
  }
  if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS) {
    throw new VaultError('corrupt', 'This vault uses an invalid key setup.');
  }

  const implementation = subtle();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveVaultKey(pin, salt, iterations);
  const encrypted = await implementation.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(normalized),
  );

  return {
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt),
    iterations,
  };
}

/** Decrypts a stored card number. A wrong PIN throws a `wrong-pin` VaultError. */
export async function decryptCardNumber(secret: CardSecret, pin: string): Promise<string> {
  if (!isValidVaultPin(pin)) {
    throw new VaultError('wrong-pin', 'Enter your four-digit PIN.');
  }
  if (
    !Number.isInteger(secret.iterations) ||
    secret.iterations < MIN_ITERATIONS ||
    !secret.ciphertext ||
    !secret.iv ||
    !secret.salt
  ) {
    throw new VaultError('corrupt', 'The saved card number is damaged. Remove and re-add it.');
  }

  let salt: Uint8Array<ArrayBuffer>;
  let iv: Uint8Array<ArrayBuffer>;
  let ciphertext: Uint8Array<ArrayBuffer>;
  try {
    salt = base64ToBytes(secret.salt);
    iv = base64ToBytes(secret.iv);
    ciphertext = base64ToBytes(secret.ciphertext);
  } catch {
    throw new VaultError('corrupt', 'The saved card number is damaged. Remove and re-add it.');
  }

  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES) {
    throw new VaultError('corrupt', 'The saved card number is damaged. Remove and re-add it.');
  }

  try {
    const key = await deriveVaultKey(pin, salt, secret.iterations);
    const decrypted = await subtle().decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext,
    );
    const number = new TextDecoder().decode(decrypted);
    return normalizeCardNumber(number) ?? number;
  } catch (decryptError) {
    if (decryptError instanceof VaultError) throw decryptError;
    throw new VaultError('wrong-pin', 'Incorrect PIN. Try again.');
  }
}
