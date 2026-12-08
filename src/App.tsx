import { useEffect } from 'react';
import { useApp } from './state/AppProvider';
import { useRoute } from './lib/router';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { AddTransactionButton } from './components/AddTransactionButton';
import { TransactionSheet } from './components/TransactionSheet';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Toast } from './components/Toast';
import { Icon } from './components/Icon';
import { DashboardView } from './views/DashboardView';
import { TransactionsView } from './views/TransactionsView';
import { PeopleView } from './views/PeopleView';
import { PersonDetailView } from './views/PersonDetailView';
import { SettingsView } from './views/SettingsView';

export default function App() {
  const route = useRoute();
  const {
    loading,
    loadError,
    reload,
    confirmDialog,
    resolveConfirm,
    toast,
    dismissToast,
  } = useApp();

  useEffect(() => {
    const titles: Record<string, string> = {
      dashboard: 'OweMnia — Money & IOU Tracker',
      transactions: 'Transactions · OweMnia',
      people: 'People · OweMnia',
      person: 'Person · OweMnia',
      settings: 'Settings · OweMnia',
    };
    document.title = titles[route.name] ?? titles.dashboard;
  }, [route]);

  const ready = !loading && !loadError;

  return (
    <div className="min-h-dvh">
      <Header route={route} />

      <main className="mx-auto w-full max-w-2xl px-4 pt-5 pb-44 sm:px-6 md:pb-16">
        {loading ? (
          <LoadingState />
        ) : loadError ? (
          <LoadErrorState message={loadError} onRetry={() => void reload()} />
        ) : route.name === 'dashboard' ? (
          <DashboardView />
        ) : route.name === 'transactions' ? (
          <TransactionsView />
        ) : route.name === 'people' ? (
          <PeopleView />
        ) : route.name === 'person' ? (
          <PersonDetailView personKey={route.key} />
        ) : (
          <SettingsView />
        )}
      </main>

      {ready && route.name !== 'settings' && <AddTransactionButton />}
      <BottomNav route={route} />

      <TransactionSheet />
      <ConfirmDialog request={confirmDialog} onResolve={resolveConfirm} />
      {toast && (
        <Toast
          key={toast.id}
          message={toast.message}
          tone={toast.tone}
          onDismiss={dismissToast}
        />
      )}
    </div>
  );
}

function LoadingState() {
  return (
    <div className="space-y-3" role="status" aria-live="polite">
      <div className="flex items-center justify-between">
        <div className="h-6 w-28 animate-pulse rounded-lg bg-black/[0.05] dark:bg-white/[0.07]" />
        <div className="h-6 w-16 animate-pulse rounded-full bg-black/[0.05] dark:bg-white/[0.07]" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="h-28 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.06]" />
        <div className="h-28 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.06]" />
      </div>
      <div className="h-14 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.06]" />
      <div className="h-48 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.06]" />
      <span className="sr-only">Loading your saved data…</span>
    </div>
  );
}

function LoadErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="app-card mt-6 px-6 py-8 text-center">
      <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
        <Icon name="alertTriangle" className="size-5" />
      </div>
      <h1 className="mt-3 text-lg font-semibold">Couldn&apos;t open your data</h1>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        <Icon name="refresh" className="size-4" />
        Try again
      </button>
      <p className="mt-3 text-[11px] text-zinc-500 dark:text-zinc-400">
        Your records stay on this device. Make sure another OweMnia tab isn&apos;t blocking storage.
      </p>
    </div>
  );
}
