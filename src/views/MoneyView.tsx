import { ModulePlaceholder } from './ModulePlaceholder';

export function MoneyView() {
  return (
    <ModulePlaceholder
      icon="wallet"
      title="Money"
      subtitle="Income and expenses, in one searchable ledger."
      description="The Money module will record income and spending, support recurring transactions, and compare monthly and yearly totals. Rent payments will appear here automatically as linked expenses."
      bullets={[
        'Add income or expense with category, date and payment method',
        'Filter, search and sort every entry',
        'Monthly and yearly totals with lightweight charts',
      ]}
    />
  );
}
