# OweMnia

A private, offline-first money & IOU tracker. Record money you owe friends and colleagues, money they owe you, and always know where each person stands.

No accounts. No backend. No analytics. Everything stays on your device.

## Highlights

- **Dashboard** — outstanding totals in both directions, pending count, net balance, and recent activity.
- **Transactions** — add, edit, delete, mark paid/unpaid, search by person, filter by direction/status, sort by date.
- **People** — per-person pending totals, net outstanding balance, and full transaction history. Records are never merged.
- **Local-first** — all records live in IndexedDB; preferences in localStorage.
- **Offline PWA** — installable, app shell precached by a service worker, works without a connection after the first load.
- **Backup** — export/import a JSON file, with merge or replace options and strict validation.
- **Mobile-first UI** — bottom navigation, floating add button, light/dark/system theme, accessible tap targets.

## Stack

- React + TypeScript
- Vite
- Tailwind CSS v4
- IndexedDB (hand-written, no wrapper dependency)
- PWA manifest + Workbox service worker via `vite-plugin-pwa`
- Vitest for pure logic tests

No paid services or runtime dependencies beyond React.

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
| `npm test` | Unit tests for money, dates, summaries, filtering, backups |

## Project structure

```
src/
  components/        UI building blocks (modal, rows, nav, form sheet…)
  hooks/             Theme and install-prompt hooks
  lib/
    db.ts            IndexedDB open/read/write helpers
    money.ts         Minor-unit parsing/formatting, currency helpers
    dates.ts         Time-zone-safe YYYY-MM-DD calendar dates
    people.ts        Totals, per-person summaries, filters, sorting
    backup.ts        Strict JSON validation for import/export
    settings.ts      Theme + currency preferences (localStorage)
    router.ts        Tiny hash router with native back-button support
  state/
    AppProvider.tsx  Single source of truth for data + UI actions
  views/             Dashboard, Transactions, People, Person, Settings
  types.ts           Transaction domain model
public/
  icons/             PWA icons
  favicon.svg
```

## How data works

### Amounts

Amounts are stored as **integer minor units** (e.g. piastres/cents), so `12.50` is stored as `1250`. This avoids floating-point errors. Direction is stored separately as `i_owe` or `they_owe`; display signs and totals are derived from that field, never by storing a negative amount.

### IndexedDB

`src/lib/db.ts` opens a small database (`owemnia`) with one object store (`transactions`). No third-party database library is used.

- Data is read once into the app store on launch.
- Every add/edit/delete writes to IndexedDB before updating the UI.
- Imports are fully validated **before** touching the database.
- Bulk imports use a single read/write transaction.

Transaction dates are stored as local calendar dates (`YYYY-MM-DD`) and parsed as local dates, avoiding UTC off-by-one-day bugs. `createdAt`/`updatedAt` are ISO timestamps for stable ordering.

### Offline

The production build registers a generated service worker that precaches the HTML, CSS, JS, manifest, and icons. After the first successful load the app runs offline. The manifest enables standalone installation on Android and iOS (via Add to Home Screen).

There are no runtime network calls for app data. Fonts are system fonts, and all assets are local.

### Preferences

Theme and currency are stored in `localStorage` (`owemnia.theme`, `owemnia.currency`) — deliberately separate from financial records. Both are device-local and never transmitted.

### Backups

Export creates:

```json
{
  "app": "OweMnia",
  "version": 1,
  "exportedAt": "2026-12-08T12:00:00.000Z",
  "currency": "EGP",
  "transactions": [
    {
      "id": "…",
      "person": "Sara",
      "direction": "i_owe",
      "amountMinor": 1250,
      "date": "2026-12-01",
      "note": "Coffee",
      "status": "pending",
      "createdAt": "…",
      "updatedAt": "…",
      "paidAt": null
    }
  ]
}
```

Import validates the app name, schema version, every field, and duplicate IDs before importing. **Merge** keeps existing records and skips matching IDs. **Replace all** is guarded by an additional confirmation.

### What "pending" and "paid" mean

- Only `pending` records contribute to outstanding totals, per-person balances, and the net balance.
- `paid` records remain in history indefinitely and can be edited, marked unpaid, or deleted.
- Nothing is auto-deleted or archived.

## Deployment

### Cloudflare Pages

- Build command: `npm run build`
- Output directory: `dist`
- Framework preset: None / Vite

Pages automatically serves `index.html` for unmatched paths when the build has no top-level `404.html`, so SPA routing works without a `_redirects` file. Hash-based routing means deep links also work directly.

Do not add a catch-all rewrite such as `/* /index.html 200`: Cloudflare rejects it as an infinite loop because its HTML normalization turns `/index.html` into `/`, which matches the rule again. A catch-all rewrite can also shadow static assets such as the service worker. If this app is ever moved to Workers static assets, use `assets.not_found_handling = "single-page-application"` instead.

### Any static host

Upload the contents of `dist/` to any static host served over HTTPS. HTTPS (or localhost) is required for service workers and installation.

## Install & use on a phone

- **Android/Chrome:** open the site → menu → Install app (or use Settings → Install in the app).
- **iOS/Safari:** Share → Add to Home Screen.

## Privacy notes

- Clearing browser/site data deletes the IndexedDB records. Export a backup regularly.
- Browser storage is per-origin and per-browser; data does not sync itself between devices.
- Import only backup files you trust; imported JSON is parsed as data and never executed.
- The app requests persistent storage when supported to reduce automatic eviction risk.
