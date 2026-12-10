import { useRef, useState, type FormEvent } from 'react';
import { useApp } from '../state/AppProvider';
import type { ThemePreference } from '../lib/settings';
import {
  backupCounts,
  backupFileName,
  createBackup,
  parseBackupJSON,
  type BackupFile,
} from '../lib/backup';
import {
  CURRENCY_SUGGESTIONS,
  formatMoney,
  normalizeCurrencyCode,
} from '../lib/money';
import { formatDate } from '../lib/dates';
import { isStandalone, useInstallPrompt } from '../hooks/useInstallPrompt';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: 'monitor' | 'sun' | 'moon' }[] =
  [
    { value: 'system', label: 'System', icon: 'monitor' },
    { value: 'light', label: 'Light', icon: 'sun' },
    { value: 'dark', label: 'Dark', icon: 'moon' },
  ];

export function SettingsView() {
  const {
    transactions,
    iouPayments,
    ledgerEntries,
    recurringRules,
    rents,
    rentObligations,
    rentPayments,
    creditCards,
    cardStatements,
    savingsGoals,
    savingsEntries,
    currency,
    setCurrency,
    theme,
    setTheme,
    mergeBackup,
    replaceBackup,
    clearAll,
    confirm,
    showToast,
  } = useApp();

  const data = {
    transactions,
    iouPayments,
    ledgerEntries,
    recurringRules,
    rents,
    rentObligations,
    rentPayments,
    creditCards,
    cardStatements,
    savingsGoals,
    savingsEntries,
  };
  const totalRecords = backupCounts(data);

  const { canInstall, promptInstall } = useInstallPrompt();
  const standalone = isStandalone();

  const [currencyInput, setCurrencyInput] = useState(currency);
  const [currencyError, setCurrencyError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupFile | null>(null);
  const [importing, setImporting] = useState(false);

  function handleCurrencySubmit(event: FormEvent) {
    event.preventDefault();
    const normalized = normalizeCurrencyCode(currencyInput);
    if (!normalized) {
      setCurrencyError('Use a 3-letter code, like EGP or USD.');
      return;
    }
    setCurrencyError('');
    setCurrency(normalized);
    setCurrencyInput(normalized);
    showToast(`Currency set to ${normalized}`);
  }

  function handleExport() {
    try {
      const backup = createBackup(data, currency);
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = backupFileName();
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('Backup downloaded');
    } catch {
      showToast("Couldn't create the backup file.", 'error');
    }
  }

  async function handleFileSelected(file: File | undefined) {
    if (!file) return;
    try {
      const text = await file.text();
      const backup = parseBackupJSON(text);
      setPendingBackup(backup);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Couldn't read that backup.", 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleMerge() {
    if (!pendingBackup) return;
    setImporting(true);
    try {
      const { added, skipped } = await mergeBackup(pendingBackup);
      setPendingBackup(null);
      showToast(
        added === 0
          ? 'No new records to add'
          : `Imported ${added} record${added === 1 ? '' : 's'}${skipped > 0 ? `, skipped ${skipped} duplicate${skipped === 1 ? '' : 's'}` : ''}`,
      );
    } catch {
      showToast("Couldn't import that backup.", 'error');
    } finally {
      setImporting(false);
    }
  }

  async function handleReplace() {
    if (!pendingBackup) return;
    const incomingCount = backupCounts(pendingBackup);

    const confirmed = await confirm({
      title: 'Replace all data?',
      description: `This deletes your current ${totalRecords} record${totalRecords === 1 ? '' : 's'} and replaces them with ${incomingCount} from the backup. Card numbers saved in the vault are not in backups, so they will be removed too. This cannot be undone.`,
      confirmLabel: 'Replace all',
      tone: 'danger',
    });
    if (!confirmed) return;

    setImporting(true);
    try {
      await replaceBackup(pendingBackup);
      const importedCurrency = pendingBackup.currency
        ? normalizeCurrencyCode(pendingBackup.currency)
        : null;
      if (importedCurrency) {
        setCurrency(importedCurrency);
        setCurrencyInput(importedCurrency);
      }
      setPendingBackup(null);
      showToast(`Replaced data with ${incomingCount} record${incomingCount === 1 ? '' : 's'}`);
    } catch {
      showToast("Couldn't import that backup.", 'error');
    } finally {
      setImporting(false);
    }
  }

  async function handleClearAll() {
    const confirmed = await confirm({
      title: 'Erase all data?',
      description: `This permanently deletes all ${totalRecords} record${totalRecords === 1 ? '' : 's'} from this device, including card numbers in the vault. Export a JSON backup first if you may need them.`,
      confirmLabel: 'Erase everything',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await clearAll();
      showToast('All data erased', 'info');
    } catch {
      showToast("Couldn't erase your data. Please try again.", 'error');
    }
  }

  async function handleInstall() {
    const accepted = await promptInstall();
    if (accepted) showToast('Installing OweMnia');
  }

  const backupDates = pendingBackup
    ? [...pendingBackup.transactions.map((transaction) => transaction.date)].sort()
    : [];
  const backupRange =
    backupDates.length > 0
      ? backupDates[0] === backupDates[backupDates.length - 1]
        ? formatDate(backupDates[0])
        : `${formatDate(backupDates[0])} – ${formatDate(backupDates[backupDates.length - 1])}`
      : 'No dated transactions';

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Appearance, currency, and your local data.
      </p>

      <div className="mt-4 space-y-3">
        <section className="app-card p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500 dark:bg-white/[0.06] dark:text-zinc-400">
              <Icon name={theme === 'dark' ? 'moon' : theme === 'light' ? 'sun' : 'monitor'} className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold">Appearance</h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Follow your device, or pick a theme.
              </p>
            </div>
          </div>

          <div
            className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-white/[0.05]"
            role="group"
            aria-label="Theme"
          >
            {THEME_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setTheme(option.value)}
                aria-pressed={theme === option.value}
                className={[
                  'flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors',
                  theme === option.value
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200',
                ].join(' ')}
              >
                <Icon name={option.icon} className="size-3.5" />
                {option.label}
              </button>
            ))}
          </div>
        </section>

        <section className="app-card p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500 dark:bg-white/[0.06] dark:text-zinc-400">
              <Icon name="coins" className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold">Currency</h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Display only — amounts are never converted.
              </p>
            </div>
          </div>

          <form onSubmit={handleCurrencySubmit} className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={currencyInput}
                onChange={(event) => {
                  setCurrencyInput(
                    event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3),
                  );
                  setCurrencyError('');
                }}
                list="currency-codes"
                maxLength={3}
                aria-label="Currency code"
                aria-invalid={Boolean(currencyError)}
                className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm font-semibold tracking-wide text-zinc-900 uppercase focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
              />
              <datalist id="currency-codes">
                {CURRENCY_SUGGESTIONS.map((code) => (
                  <option key={code} value={code} />
                ))}
              </datalist>
            </div>
            <button
              type="submit"
              className="h-11 shrink-0 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Save
            </button>
          </form>
          {currencyError ? (
            <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {currencyError}
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              Preview: {formatMoney(125050, currency)}
            </p>
          )}
        </section>

        <section className="app-card p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500 dark:bg-white/[0.06] dark:text-zinc-400">
              <Icon name="database" className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold">Your data</h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {totalRecords} record{totalRecords === 1 ? '' : 's'} stored in
                this browser.
              </p>
            </div>
          </div>

          <div className="mt-3 divide-y divide-black/[0.05] rounded-xl border border-black/[0.06] dark:divide-white/[0.06] dark:border-white/[0.08]">
            <div className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Export backup</p>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Save all records as a JSON file.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
              >
                <Icon name="download" className="size-3.5" />
                Export
              </button>
            </div>

            <div className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Import backup</p>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Restore or merge an OweMnia JSON file.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
              >
                <Icon name="upload" className="size-3.5" />
                Import
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                aria-label="Choose backup file"
                onChange={(event) => void handleFileSelected(event.target.files?.[0])}
              />
            </div>
          </div>

          <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            <Icon name="info" className="mt-0.5 size-3.5 shrink-0" />
            Clearing your browser storage also clears OweMnia. Export a backup regularly.
          </p>
        </section>

        <section className="app-card p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500 dark:bg-white/[0.06] dark:text-zinc-400">
              <Icon name="smartphone" className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold">Install app</h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {standalone
                  ? 'OweMnia is installed and ready offline.'
                  : canInstall
                    ? 'Add OweMnia to your home screen.'
                    : 'Use your browser menu → “Add to Home Screen” or “Install app”. On iPhone, use Share → Add to Home Screen.'}
              </p>
            </div>
            {standalone ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                <Icon name="check" className="size-3" />
                Installed
              </span>
            ) : (
              canInstall && (
                <button
                  type="button"
                  onClick={() => void handleInstall()}
                  className="h-9 shrink-0 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
                >
                  Install
                </button>
              )
            )}
          </div>
        </section>

        <section className="app-card p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Icon name="shield" className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold">Private by design</h2>
              <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                <li>No account, no server, no tracking.</li>
                <li>Money, rent, card, savings and IOU records stay in IndexedDB on this device only.</li>
                <li>Card numbers are encrypted and never included in backups.</li>
                <li>The entire app is cached for offline use after the first load.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-rose-200/70 bg-white p-4 dark:border-rose-400/20 dark:bg-[#10151a]">
          <h2 className="text-sm font-semibold text-rose-700 dark:text-rose-400">Danger zone</h2>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            Erase every record from this browser, including the card vault. This cannot be undone.
          </p>
          <button
            type="button"
            onClick={() => void handleClearAll()}
            disabled={totalRecords === 0}
            className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-40 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
          >
            <Icon name="trash" className="size-3.5" />
            Erase all data
          </button>
        </section>
      </div>

      <p className="mt-6 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
        OweMnia v2.0.0 · Offline-first
      </p>

      {pendingBackup && (
        <Modal
          title="Import backup"
          description="Choose how to bring these records in."
          onClose={() => setPendingBackup(null)}
          footer={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                disabled={importing}
                className="h-11 flex-1 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleMerge()}
                disabled={importing}
                className="h-11 flex-1 rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {importing ? 'Importing…' : 'Merge'}
              </button>
              <button
                type="button"
                onClick={() => void handleReplace()}
                disabled={importing}
                className="h-11 flex-1 rounded-xl bg-rose-600 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                Replace all
              </button>
            </div>
          }
        >
          <div className="space-y-3 pt-1">
            <div className="rounded-xl border border-black/[0.06] bg-zinc-50 p-3 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">Records</span>
                <span className="tnum text-sm font-semibold">
                  {backupCounts(pendingBackup)}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                {pendingBackup.transactions.length} IOU
                {pendingBackup.transactions.length === 1 ? '' : 's'} ·{' '}
                {pendingBackup.ledgerEntries.length} money ·{' '}
                {pendingBackup.rents.length} rent
                {pendingBackup.rents.length === 1 ? '' : 's'} ·{' '}
                {pendingBackup.creditCards.length} card
                {pendingBackup.creditCards.length === 1 ? '' : 's'} ·{' '}
                {pendingBackup.savingsGoals.length} savings goal
                {pendingBackup.savingsGoals.length === 1 ? '' : 's'}
              </p>
              <div className="mt-1.5 flex items-baseline justify-between gap-3">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">IOU date range</span>
                <span className="text-right text-xs font-medium">{backupRange}</span>
              </div>
              {pendingBackup.currency && (
                <div className="mt-1.5 flex items-baseline justify-between gap-3">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    Export currency
                  </span>
                  <span className="text-xs font-medium">{pendingBackup.currency}</span>
                </div>
              )}
            </div>

            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              <strong className="font-semibold text-zinc-700 dark:text-zinc-200">Merge</strong>{' '}
              keeps your current records and skips duplicates by ID, card month or rent
              period.{' '}
              <strong className="font-semibold text-rose-600 dark:text-rose-400">
                Replace all
              </strong>{' '}
              deletes current data and the card vault first. Card numbers are never in
              backups.
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
}
