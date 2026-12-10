# OweMnia

A private, offline-first personal finance app. Track income and expenses, rent, credit-card statements, savings goals, and money you owe or are owed — all in one place.

No accounts. No backend. No analytics. Everything stays on your device.

## Highlights

- **Dashboard** — available balance, monthly cash flow, outstanding debts, savings progress, and open IOUs across every module.
- **Money** — income and expense entries with category, date, payment method, notes, recurring rules, search/filter/sort, and monthly summaries.
- **Rent** — multiple rents with due dates, charges, partial payments, payment history, pause/resume, and a linked expense in the ledger.
- **Cards** — monthly closing balances per card, statement issue/due dates, missing-month hints, and a Paid/Not Paid toggle.
- **Card vault** — card numbers encrypted with a 4-digit PIN, masked by default, copied only after unlocking, and auto-locked after 30 seconds away.
- **Savings** — multiple goals with target dates, contribution/withdrawal history, and progress. Moves into savings are transfers, not expenses.
- **IOUs** — people, partial repayments, repayment history, derived Pending/Partial/Paid status, and per-person outstanding summaries.
- **Local-first** — all records live in IndexedDB; preferences live in localStorage.
- **Offline PWA** — installable, app shell precached by a service worker, works without a connection after the first load.
- **Backup** — export/import every module as JSON, with merge or replace and strict validation. Card numbers are never exported.
- **Mobile-first UI** — bottom navigation, light/dark/system theme, responsive layouts, accessible tap targets, and lightweight SVG charts.

## Stack

- React + TypeScript
- Vite
- Tailwind CSS v4
- Dexie.js over IndexedDB
- PWA manifest + Workbox service worker via `vite-plugin-pwa`
- Vitest with `fake-indexeddb` for data-layer and pure-logic tests

No paid services, no chart library, and no runtime network calls for app data.

## Getting started

```bash
npm install
npm run dev
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Preview the production build (service worker active) |
| `npm run typecheck` | TypeScript only |
| `npm test` | Unit and data-layer tests |

## Project structure

```
src/
  components/        UI building blocks (modal, rows, nav, form sheets…)
  hooks/             Theme and install-prompt hooks
  data/
    db.ts            Dexie schema and object stores
    client.ts        Database open/error normalization
    snapshot.ts      Load/merge/replace/clear all app data
    *.ts             Repositories for money, rent, cards, savings, IOUs, vault
  lib/
    finance.ts       Shared totals, summaries, and chart series
    people.ts        Per-person summaries and IOU filters
    creditCards.ts   Statement dates, overdue checks, missing months
    rent.ts          Rent periods and overlap helpers
    backup.ts        Strict JSON validation for import/export
    money.ts         Minor-unit parsing/formatting, currency helpers
    dates.ts         Time-zone-safe YYYY-MM-DD calendar dates
    settings.ts      Theme + currency preferences (localStorage)
    router.ts        Tiny hash router with native back-button support
  state/
    AppProvider.tsx  Single source of truth for data + UI actions
  views/             Dashboard, Money, Rent, Cards, Savings, People, Settings
  types.ts           Domain models for every module
public/
  icons/             PWA icons
  _redirects         Cloudflare Pages SPA fallback
  favicon.svg
```

## How data works

### Amounts and dates

Amounts are stored as **integer minor units** (e.g. piastres/cents), so `12.50` is stored as `1250`. This avoids floating-point errors. IOU direction is stored separately as `i_owe` or `they_owe`; display signs and totals are derived from that field, never by storing a negative amount.

Dates are local calendar dates (`YYYY-MM-DD`) and parsed as local dates, avoiding UTC off-by-one-day bugs. `createdAt`/`updatedAt` are ISO timestamps for stable ordering.

### IndexedDB stores

Dexie manages one database (`owemnia`). The v2 schema keeps the original IOU `transactions` store and adds stores for:

`iouPayments`, `ledgerEntries`, `recurringRules`, `rents`, `rentObligations`, `rentPayments`, `creditCards`, `cardStatements`, `cardSecrets`, `savingsGoals`, and `savingsEntries`.

- Data is read once into the app store on launch.
- Every add/edit/delete writes to IndexedDB before updating the UI.
- Imports are fully validated **before** touching the database.
- Multi-record writes (rent + ledger, deletes with cascades, imports) use single transactions.
- Unique indexes prevent duplicates such as one statement per card per month and one obligation per rent period.

### Totals without double counting

- Rent payments create one linked ledger expense, so rent is counted once through the ledger.
- IOU repayments and card payoffs are debt settlements, not income or expenses, so they never enter the ledger.
- Savings contributions and withdrawals are transfers. **Available balance = income − expenses − (contributions − withdrawals)**.
- Person balances use outstanding amounts after recorded repayments, not raw IOU totals.
- Card debt is the sum of unpaid statement balances only.

### Card vault

Card numbers are encrypted in the browser with AES-GCM-256 and a key derived from the 4-digit PIN using PBKDF2-SHA256 (600,000 iterations, unique 16-byte salt and 12-byte IV per secret). The PIN, derived key, and plaintext number are never stored, logged, included in dashboards, or written to backups. The number is decrypted only while the card screen is open, masked in the UI, and cleared on navigation or after 30 seconds away. No CVV or banking credentials are stored.

### Backups

Export creates a version 2 JSON file containing:

`transactions`, `iouPayments`, `ledgerEntries`, `recurringRules`, `rents`, `rentObligations`, `rentPayments`, `creditCards`, `cardStatements`, `savingsGoals`, and `savingsEntries`.

The file also includes `app`, `version`, `exportedAt`, and `currency`. Card numbers (`cardSecrets`) are deliberately excluded.

Import validates the app name, schema version, every field, and duplicate IDs before importing. Version 1 transaction-only backups remain readable. **Merge** keeps existing records and skips duplicates by ID or natural key (card month, rent period). **Replace all** clears current data and the card vault first, after an extra confirmation.

### Pending and paid

- Only `pending` IOU records contribute to outstanding totals and net balance.
- Partially repaid IOUs stay `pending`; full coverage sets them to `paid`.
- `paid` records remain in history and can be marked unpaid, edited, or deleted.
- Card statements stay outstanding until toggled to Paid.
- Nothing is auto-deleted or archived.

## Privacy notes

- Clearing browser/site data deletes the IndexedDB records. Export a backup regularly.
- Browser storage is per-origin and per-browser; data does not sync itself between devices.
- Import only backup files you trust; imported JSON is parsed as data and never executed.
- Reminders are in-app only; the app does not schedule background notifications while closed.
- The app requests persistent storage when supported to reduce automatic eviction risk.

## Deployment

### Cloudflare Pages

- Build command: `npm run build`
- Output directory: `dist`
- Framework preset: None / Vite

`public/_redirects` provides the SPA fallback. Hash-based routing means deep links also work without server rewrites.

### Any static host

Upload the contents of `dist/` to any static host served over HTTPS. HTTPS (or localhost) is required for service workers and installation.

## Install and use on a phone

- **Android/Chrome:** open the site → menu → Install app (or use Settings → Install in the app).
- **iOS/Safari:** Share → Add to Home Screen.
