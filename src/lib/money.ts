/** Currency codes offered as suggestions. Any valid 3-letter code can be used. */
export const CURRENCY_SUGGESTIONS = [
  'EGP',
  'USD',
  'EUR',
  'GBP',
  'SAR',
  'AED',
  'KWD',
  'QAR',
  'JOD',
  'MAD',
  'INR',
  'PKR',
  'TRY',
  'CAD',
  'AUD',
  'CHF',
  'SEK',
  'NOK',
  'DKK',
  'JPY',
  'CNY',
  'BRL',
  'ZAR',
] as const;

export const DEFAULT_CURRENCY = 'EGP';

export function normalizeCurrencyCode(value: string): string | null {
  const code = value.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : null;
}

const formatterCache = new Map<string, Intl.NumberFormat>();

function getFormatter(currency: string): Intl.NumberFormat {
  const cached = formatterCache.get(currency);
  if (cached) return cached;

  let formatter: Intl.NumberFormat;
  try {
    formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch {
    formatter = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  formatterCache.set(currency, formatter);
  return formatter;
}

/** Formats integer minor units, e.g. 125050 → "E£1,250.50". */
export function formatMoney(amountMinor: number, currency: string): string {
  const safeAmount = Number.isFinite(amountMinor) ? amountMinor : 0;
  return getFormatter(currency).format(safeAmount / 100);
}

/** A plain currency symbol/code, used beside amount inputs. */
export function currencySymbol(currency: string): string {
  try {
    const parts = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0);
    return parts.find((part) => part.type === 'currency')?.value ?? currency;
  } catch {
    return currency;
  }
}

/**
 * Parses a user-entered decimal amount to integer minor units.
 * Rejects zero, negatives, more than two decimals and malformed input.
 */
export function parseAmountToMinor(raw: string): number | null {
  const minor = parseMinorAllowZero(raw);
  return minor !== null && minor > 0 ? minor : null;
}

/** Like `parseAmountToMinor`, but allows an exact zero (e.g. a card balance). */
export function parseAmountToMinorAllowZero(raw: string): number | null {
  return parseMinorAllowZero(raw);
}

function parseMinorAllowZero(raw: string): number | null {
  const cleaned = raw.replace(/[\s,]/g, '').replace(/^\+/, '');
  if (!/^\d*(?:\.\d{0,2})?$/.test(cleaned) || cleaned === '' || cleaned === '.') {
    return null;
  }

  const [whole = '0', fraction = ''] = cleaned.split('.');
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));

  if (!Number.isSafeInteger(minor) || minor < 0 || minor > 99_999_999_999) {
    return null;
  }
  return minor;
}

/** 125050 → "1250.50" for editing in a text input. */
export function amountToInput(amountMinor: number): string {
  const whole = Math.trunc(amountMinor / 100);
  const fraction = Math.abs(amountMinor % 100);
  return fraction === 0 ? String(whole) : `${whole}.${String(fraction).padStart(2, '0')}`;
}
