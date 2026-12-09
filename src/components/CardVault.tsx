import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { CardSecret, CreditCard } from '../types';
import { useApp } from '../state/AppProvider';
import { deleteCardSecretDb, getCardSecretDb, putCardSecretDb } from '../data/vault';
import {
  decryptCardNumber,
  encryptCardNumber,
  isValidVaultPin,
  maskCardNumber,
  normalizeCardNumber,
  VAULT_AUTO_LOCK_MS,
  VAULT_PIN_LENGTH,
  VaultError,
} from '../lib/vault';
import { Modal } from './Modal';
import { Icon } from './Icon';

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to the legacy path below.
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

const maskFor = (unlockedNumber: string | null): string =>
  maskCardNumber(unlockedNumber ?? null);

/**
 * PIN-locked card-number vault for a single card.
 *
 * The encrypted record is read directly from IndexedDB only while this section
 * is mounted. The decrypted number lives in component state only and is dropped
 * after 30 seconds without activity, on tab hide, or when the card screen closes.
 */
export function CardVault({ card }: { card: CreditCard }) {
  const { confirm, showToast } = useApp();
  const [secret, setSecret] = useState<CardSecret | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [unlockedNumber, setUnlockedNumber] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  const generationRef = useRef(0);
  const locked = unlockedNumber === null;

  const lock = useCallback(() => {
    generationRef.current += 1;
    setUnlockedNumber(null);
    setPin('');
    setError('');
    setFormOpen(false);
  }, []);

  useEffect(() => {
    lock();
  }, [card.id, lock]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');

    getCardSecretDb(card.id)
      .then((stored) => {
        if (!cancelled) setSecret(stored ?? null);
      })
      .catch(() => {
        if (!cancelled) setLoadError('Could not open the vault on this device.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [card.id]);

  useEffect(() => {
    if (locked) return;

    let timer = 0;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(lock, VAULT_AUTO_LOCK_MS);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') lock();
    };

    reset();
    window.addEventListener('pointerdown', reset);
    window.addEventListener('keydown', reset);
    window.addEventListener('touchstart', reset, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', reset);
      window.removeEventListener('keydown', reset);
      window.removeEventListener('touchstart', reset);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [locked, lock]);

  async function handleUnlock(event: FormEvent) {
    event.preventDefault();
    if (!secret || busy) return;

    if (!isValidVaultPin(pin)) {
      setError('Enter your four-digit PIN.');
      return;
    }

    const generation = generationRef.current;
    setBusy(true);
    setError('');
    try {
      const value = await decryptCardNumber(secret, pin);
      if (generation !== generationRef.current) return;
      setUnlockedNumber(value);
      setPin('');
    } catch (unlockError) {
      if (generation !== generationRef.current) return;
      setError(
        unlockError instanceof VaultError
          ? unlockError.message
          : 'Could not unlock the vault.',
      );
      setPin('');
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    if (!unlockedNumber) return;
    const copied = await copyToClipboard(unlockedNumber);
    showToast(
      copied ? 'Card number copied' : 'Could not copy on this device.',
      copied ? 'success' : 'error',
    );
  }

  async function handleRemove() {
    const confirmed = await confirm({
      title: 'Remove the saved card number?',
      description:
        'The encrypted number is deleted permanently. The card and its closing balances stay, but the number can only be added again by typing it in.',
      confirmLabel: 'Remove number',
      tone: 'danger',
    });
    if (!confirmed) return;

    setBusy(true);
    try {
      await deleteCardSecretDb(card.id);
      lock();
      setSecret(null);
      setError('');
      showToast('Card number removed', 'info');
    } catch {
      setError('Could not remove the saved number.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="app-card mt-3 p-4" aria-labelledby="vault-heading">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
          <Icon name="lock" className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 id="vault-heading" className="text-sm font-semibold">
              Card number vault
            </h2>
            {!loading && secret && (
              <span
                className={[
                  'rounded-full px-1.5 py-0.5 text-[9px] font-semibold',
                  locked
                    ? 'bg-zinc-100 text-zinc-500 dark:bg-white/10 dark:text-zinc-400'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
                ].join(' ')}
              >
                {locked ? 'Locked' : 'Unlocked'}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            Encrypted on this device. The PIN is never stored and the number is never
            included in backups or totals.
          </p>
        </div>
      </div>

      {loading ? (
        <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">Checking vault…</p>
      ) : loadError ? (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <Icon name="alertTriangle" className="mt-0.5 size-3.5 shrink-0" />
          {loadError}
        </p>
      ) : !secret ? (
        <div className="mt-3">
          <p className="tnum text-base font-semibold tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
            {maskFor(null)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            No card number saved. Closing balances work without it.
          </p>
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Icon name="lock" className="size-3.5" />
            Add card number
          </button>
        </div>
      ) : (
        <>
          <p className="tnum mt-3 text-base font-semibold tracking-[0.14em] text-zinc-700 dark:text-zinc-200">
            {maskFor(locked ? null : unlockedNumber)}
          </p>

          {locked ? (
            <>
              <form onSubmit={(event) => void handleUnlock(event)} className="mt-3 flex gap-2">
                <label htmlFor={`vault-pin-${card.id}`} className="sr-only">
                  Four-digit vault PIN
                </label>
                <input
                  id={`vault-pin-${card.id}`}
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={VAULT_PIN_LENGTH}
                  value={pin}
                  onChange={(event) => {
                    setPin(event.target.value.replace(/\D/g, '').slice(0, VAULT_PIN_LENGTH));
                    setError('');
                  }}
                  placeholder="4-digit PIN"
                  className="tnum h-9 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 text-sm tracking-[0.3em] text-zinc-900 placeholder:tracking-normal placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
                />
                <button
                  type="submit"
                  disabled={busy || pin.length !== VAULT_PIN_LENGTH}
                  className="h-9 shrink-0 rounded-lg bg-zinc-900 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  {busy ? 'Opening…' : 'Unlock'}
                </button>
              </form>

              {error && (
                <p
                  role="alert"
                  className="mt-2 flex items-start gap-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                >
                  <Icon name="alertTriangle" className="mt-0.5 size-3 shrink-0" />
                  {error}
                </p>
              )}

              <button
                type="button"
                onClick={() => void handleRemove()}
                disabled={busy}
                className="mt-2 text-[11px] font-semibold text-zinc-500 underline-offset-2 hover:underline disabled:opacity-50 dark:text-zinc-400"
              >
                Forgot PIN? Remove the saved number
              </button>
            </>
          ) : (
            <>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  <Icon name="copy" className="size-3.5" />
                  Copy number
                </button>
                <button
                  type="button"
                  onClick={() => setFormOpen(true)}
                  disabled={busy}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
                >
                  <Icon name="refresh" className="size-3.5" />
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => void handleRemove()}
                  disabled={busy}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                >
                  <Icon name="trash" className="size-3.5" />
                  Remove
                </button>
              </div>

              {error && (
                <p
                  role="alert"
                  className="mt-2 flex items-start gap-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                >
                  <Icon name="alertTriangle" className="mt-0.5 size-3 shrink-0" />
                  {error}
                </p>
              )}

              <p className="mt-2 flex items-center gap-1 text-[10px] text-zinc-400 dark:text-zinc-500">
                <Icon name="clock" className="size-3" />
                Locks automatically after {VAULT_AUTO_LOCK_MS / 1000} seconds without activity.
              </p>
            </>
          )}
        </>
      )}

      {formOpen && (
        <VaultSetupSheet
          card={card}
          previous={secret}
          onClose={() => setFormOpen(false)}
          onSaved={(saved) => {
            setSecret(saved);
            setFormOpen(false);
            lock();
            showToast(secret ? 'Card number replaced and locked' : 'Card number saved and locked');
          }}
        />
      )}
    </section>
  );
}

function VaultSetupSheet({
  card,
  previous,
  onClose,
  onSaved,
}: {
  card: CreditCard;
  previous: CardSecret | null;
  onClose: () => void;
  onSaved: (secret: CardSecret) => void;
}) {
  const [number, setNumber] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const normalized = normalizeCardNumber(number);
    if (!normalized) {
      setError('Enter a card number with 12 to 19 digits. Spaces and dashes are fine.');
      return;
    }
    if (!isValidVaultPin(pin)) {
      setError(`Choose a ${VAULT_PIN_LENGTH}-digit PIN.`);
      return;
    }
    if (pin !== confirmPin) {
      setError('The two PINs do not match.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const encrypted = await encryptCardNumber(normalized, pin);
      const now = new Date().toISOString();
      const secret: CardSecret = {
        cardId: card.id,
        ...encrypted,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      await putCardSecretDb(secret);
      onSaved(secret);
    } catch (saveError) {
      setError(
        saveError instanceof VaultError ? saveError.message : 'Could not save the card number.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={previous ? 'Replace card number' : 'Add card number'}
      description={`${card.name} · locked with a four-digit PIN.`}
      onClose={onClose}
      variant="sheet"
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-11 flex-1 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="vault-form"
            disabled={saving}
            className="h-11 flex-[1.6] rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? 'Encrypting…' : previous ? 'Replace and lock' : 'Save and lock'}
          </button>
        </div>
      }
    >
      <form id="vault-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4 pt-1">
        <div>
          <label
            htmlFor="vault-number"
            className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
          >
            Card number
          </label>
          <input
            id="vault-number"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            maxLength={32}
            value={number}
            onChange={(event) => {
              setNumber(event.target.value);
              setError('');
            }}
            placeholder="1234 5678 9012 3456"
            className="tnum mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm tracking-wide text-zinc-900 placeholder:text-zinc-400 placeholder:tracking-normal focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            Digits only; spaces and dashes are ignored. 12–19 digits.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="vault-new-pin"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              PIN
            </label>
            <input
              id="vault-new-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={VAULT_PIN_LENGTH}
              value={pin}
              onChange={(event) => {
                setPin(event.target.value.replace(/\D/g, '').slice(0, VAULT_PIN_LENGTH));
                setError('');
              }}
              placeholder="••••"
              className="tnum mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm tracking-[0.3em] text-zinc-900 placeholder:tracking-normal placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
            />
          </div>
          <div>
            <label
              htmlFor="vault-confirm-pin"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Confirm PIN
            </label>
            <input
              id="vault-confirm-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={VAULT_PIN_LENGTH}
              value={confirmPin}
              onChange={(event) => {
                setConfirmPin(
                  event.target.value.replace(/\D/g, '').slice(0, VAULT_PIN_LENGTH),
                );
                setError('');
              }}
              placeholder="••••"
              className="tnum mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm tracking-[0.3em] text-zinc-900 placeholder:tracking-normal placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
            />
          </div>
        </div>

        <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          <Icon name="alertTriangle" className="mt-0.5 size-3.5 shrink-0" />
          There is no PIN recovery. If you forget it, the saved number can only be removed
          and typed in again. The PIN itself is never stored.
        </p>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <Icon name="alertTriangle" className="mt-0.5 size-3.5 shrink-0" />
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
