import { useApp } from '../state/AppProvider';
import { Icon } from './Icon';

export function AddTransactionButton() {
  const { openAddForm } = useApp();

  return (
    <button
      type="button"
      onClick={() => openAddForm()}
      className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex size-14 items-center justify-center rounded-full bg-zinc-900 text-white shadow-[0_8px_24px_-6px_rgba(0,0,0,0.45)] transition-transform hover:bg-zinc-800 active:scale-95 md:right-[calc((100vw-42rem)/2+1.5rem)] md:bottom-8 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
      aria-label="Add transaction"
      title="Add transaction"
    >
      <Icon name="plus" className="size-6" strokeWidth={2.2} />
    </button>
  );
}
