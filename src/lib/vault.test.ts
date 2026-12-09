import { describe, expect, it } from 'vitest';
import type { CardSecret } from '../types';
import {
  decryptCardNumber,
  encryptCardNumber,
  groupCardNumber,
  isValidVaultPin,
  maskCardNumber,
  normalizeCardNumber,
  VaultError,
} from './vault';

const CARD_NUMBER = '4111111111111111';
const PIN = '1234';
const TEST_ITERATIONS = 100_000;

function makeSecret(overrides: Partial<CardSecret> = {}): CardSecret {
  return {
    cardId: 'card-1',
    ciphertext: 'AAAA',
    iv: 'AAAAAAAAAAAAAAAA',
    salt: 'AAAAAAAAAAAAAAAAAAAAAA==',
    iterations: TEST_ITERATIONS,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    ...overrides,
  };
}

describe('vault input helpers', () => {
  it('accepts only four-digit PINs', () => {
    expect(isValidVaultPin('1234')).toBe(true);
    expect(isValidVaultPin('0000')).toBe(true);
    expect(isValidVaultPin('123')).toBe(false);
    expect(isValidVaultPin('12345')).toBe(false);
    expect(isValidVaultPin('12a4')).toBe(false);
    expect(isValidVaultPin('')).toBe(false);
  });

  it('normalizes spaced and dashed card numbers', () => {
    expect(normalizeCardNumber('4111 1111 1111 1111')).toBe(CARD_NUMBER);
    expect(normalizeCardNumber('4111-1111-1111-1111')).toBe(CARD_NUMBER);
    expect(normalizeCardNumber('4111111111111111')).toBe(CARD_NUMBER);
  });

  it('rejects malformed or implausible card numbers', () => {
    expect(normalizeCardNumber('4111 1111 1111 111a')).toBeNull();
    expect(normalizeCardNumber('1234')).toBeNull();
    expect(normalizeCardNumber('12345678901234567890')).toBeNull();
    expect(normalizeCardNumber('')).toBeNull();
  });

  it('groups and masks numbers without leaking the middle digits', () => {
    expect(groupCardNumber(CARD_NUMBER)).toBe('4111 1111 1111 1111');
    expect(maskCardNumber(CARD_NUMBER)).toBe('•••• •••• •••• 1111');
    expect(maskCardNumber(null)).toBe('•••• •••• •••• ••••');
  });
});

describe('encryptCardNumber', () => {
  it('round-trips a card number with its PIN', async () => {
    const ciphertext = await encryptCardNumber(CARD_NUMBER, PIN, TEST_ITERATIONS);
    const secret = makeSecret(ciphertext);

    expect(await decryptCardNumber(secret, PIN)).toBe(CARD_NUMBER);
  });

  it('uses a fresh salt and IV on every save', async () => {
    const first = await encryptCardNumber(CARD_NUMBER, PIN, TEST_ITERATIONS);
    const second = await encryptCardNumber(CARD_NUMBER, PIN, TEST_ITERATIONS);

    expect(first.salt).not.toBe(second.salt);
    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });

  it('never stores the number or PIN in the secret fields', async () => {
    const ciphertext = await encryptCardNumber(CARD_NUMBER, PIN, TEST_ITERATIONS);
    const fields = [ciphertext.ciphertext, ciphertext.iv, ciphertext.salt].join(' ');

    expect(fields).not.toContain(CARD_NUMBER);
    expect(fields).not.toContain(PIN);
  });

  it('rejects an invalid PIN or card number', async () => {
    await expect(encryptCardNumber(CARD_NUMBER, '123', TEST_ITERATIONS)).rejects.toMatchObject({
      code: 'invalid-pin',
    });
    await expect(encryptCardNumber('123', PIN, TEST_ITERATIONS)).rejects.toMatchObject({
      code: 'invalid-number',
    });
  });

  it('refuses a dangerously low iteration count', async () => {
    await expect(encryptCardNumber(CARD_NUMBER, PIN, 1_000)).rejects.toMatchObject({
      code: 'corrupt',
    });
  });
});

describe('decryptCardNumber', () => {
  it('rejects a wrong PIN', async () => {
    const ciphertext = await encryptCardNumber(CARD_NUMBER, PIN, TEST_ITERATIONS);
    const secret = makeSecret(ciphertext);

    await expect(decryptCardNumber(secret, '9999')).rejects.toBeInstanceOf(VaultError);
    await expect(decryptCardNumber(secret, '9999')).rejects.toMatchObject({
      code: 'wrong-pin',
    });
  });

  it('rejects damaged data instead of returning garbage', async () => {
    await expect(
      decryptCardNumber(makeSecret({ ciphertext: 'not base64 !' }), PIN),
    ).rejects.toMatchObject({ code: 'corrupt' });
    await expect(
      decryptCardNumber(makeSecret({ salt: 'AAAA' }), PIN),
    ).rejects.toMatchObject({ code: 'corrupt' });
    await expect(
      decryptCardNumber(makeSecret({ iterations: 10 }), PIN),
    ).rejects.toMatchObject({ code: 'corrupt' });
  });

  it('requires a four-digit PIN before touching the key', async () => {
    await expect(decryptCardNumber(makeSecret(), '12')).rejects.toMatchObject({
      code: 'wrong-pin',
    });
  });
});
