import { useEffect } from 'react';
import { useApp } from './state/AppProvider';
import { useRoute, type Route } from './lib/router';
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
import { MoneyView } from './views/MoneyView';
import { RentView } from './views/RentView';
import { RentDetailView } from './views/RentDetailView';
import { CardsView } from './views/CardsView';
import { CardDetailView } from './views/CardDetailView';
import { SavingsView } from './views/SavingsView';
import { SavingsDetailView } from './views/SavingsDetailView';
import { MoreView } from './views/MoreView';

const TITLES: Record<Route['name'], string> = {
  dashboard: 'OweMnia — Money & IOU Tracker',
  transactions: 'Transactions · OweMnia',
  people: 'People · OweMnia',
  person: 'Person · OweMnia',
  settings: 'Settings · OweMnia',
  money: 'Money · OweMnia',
  rent: 'Rent · OweMnia',
  rentDetail: 'Rent details · OweMnia',
  cards: 'Cards · OweMnia',
  cardDetail: 'Card details · OweMnia',
  savings: 'Savings · OweMnia',
  savingsDetail: 'Savings goal · OweMnia',
  more: 'More · OweMnia',
};

const IOU_ROUTES: Route['name'][] = ['dashboard', 'transactions', 'people', 'person'];

function renderView(route: Route) {
  switch (route.name) {
    case 'transactions':
      return <TransactionsView />;
    case 'people':
      return <PeopleView />;
    case 'person':
      return <PersonDetailView personKey={route.key} />;
    case 'settings':
      return <SettingsView />;
    case 'money':
      return <MoneyView />;
    case 'rent':
      return <RentView />;
    case 'rentDetail':
      return <RentDetailView rentId={route.id} />;
    case 'cards':
      return <CardsView />;
    case 'cardDetail':
      return <CardDetailView cardId={route.id} />;
    case 'savings':
      return <SavingsView />;
    case 'savingsDetail':
      return <SavingsDetailView goalId={route.id} />;
    case 'more':
      return <MoreView />;
    default:
      return <DashboardView />;
  }
}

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
    document.title = TITLES[route.name];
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
        ) : (
          renderView(route)
        )}
      </main>

      {ready && IOU_ROUTES.includes(route.name) && <AddTransactionButton />}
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
