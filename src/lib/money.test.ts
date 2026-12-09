import { describe, expect, it } from 'vitest';
import {
  amountToInput,
  formatMoney,
  normalizeCurrencyCode,
  parseAmountToMinor,
  parseAmountToMinorAllowZero,
} from './money';

describe('parseAmountToMinor', () => {
  it('parses decimals into integer minor units', () => {
    expect(parseAmountToMinor('12.50')).toBe(1250);
    expect(parseAmountToMinor('0.5')).toBe(50);
    expect(parseAmountToMinor('.05')).toBe(5);
    expect(parseAmountToMinor('1,200.99')).toBe(120099);
    expect(parseAmountToMinor(' 7 ')).toBe(700);
  });

  it('rejects zero, negatives, malformed and over-precise values', () => {
    expect(parseAmountToMinor('')).toBeNull();
    expect(parseAmountToMinor('0')).toBeNull();
    expect(parseAmountToMinor('0.00')).toBeNull();
    expect(parseAmountToMinor('-5')).toBeNull();
    expect(parseAmountToMinor('1.234')).toBeNull();
    expect(parseAmountToMinor('12abc')).toBeNull();
    expect(parseAmountToMinor('.')).toBeNull();
    expect(parseAmountToMinor('1..2')).toBeNull();
  });

  it('allows an exact zero only through the explicit zero parser', () => {
    expect(parseAmountToMinorAllowZero('0')).toBe(0);
    expect(parseAmountToMinorAllowZero('0.00')).toBe(0);
    expect(parseAmountToMinorAllowZero('12.50')).toBe(1250);
    expect(parseAmountToMinorAllowZero('')).toBeNull();
    expect(parseAmountToMinorAllowZero('-1')).toBeNull();
  });
});

describe('amountToInput', () => {
  it('round-trips without trailing noise', () => {
    expect(amountToInput(125050)).toBe('1250.50');
    expect(amountToInput(1200)).toBe('12');
    expect(amountToInput(1205)).toBe('12.05');
    expect(parseAmountToMinor(amountToInput(999))).toBe(999);
  });
});

describe('formatMoney', () => {
  it('formats minor units with two decimals', () => {
    const formatted = formatMoney(125050, 'EGP');
    expect(formatted).toContain('1,250.50');
    expect(formatMoney(0, 'USD')).toContain('0.00');
    expect(formatMoney(-500, 'USD')).toContain('5.00');
  });
});

describe('normalizeCurrencyCode', () => {
  it('accepts three letters and rejects anything else', () => {
    expect(normalizeCurrencyCode(' egp ')).toBe('EGP');
    expect(normalizeCurrencyCode('usd')).toBe('USD');
    expect(normalizeCurrencyCode('EURO')).toBeNull();
    expect(normalizeCurrencyCode('1$')).toBeNull();
  });
});
