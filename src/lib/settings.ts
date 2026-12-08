import { DEFAULT_CURRENCY, normalizeCurrencyCode } from './money';

export type ThemePreference = 'system' | 'light' | 'dark';

const CURRENCY_KEY = 'owemnia.currency';
const THEME_KEY = 'owemnia.theme';

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode/storage restrictions: preferences simply fall back to defaults.
  }
}

export function loadCurrency(): string {
  const stored = readStorage(CURRENCY_KEY);
  return (stored && normalizeCurrencyCode(stored)) || DEFAULT_CURRENCY;
}

export function saveCurrency(currency: string): void {
  writeStorage(CURRENCY_KEY, currency);
}

export function loadTheme(): ThemePreference {
  const stored = readStorage(THEME_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
}

export function saveTheme(theme: ThemePreference): void {
  writeStorage(THEME_KEY, theme);
}

export function normalizeTheme(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function prefersDarkScheme(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyTheme(theme: ThemePreference): void {
  const isDark = theme === 'dark' || (theme === 'system' && prefersDarkScheme());
  document.documentElement.classList.toggle('dark', isDark);
}
