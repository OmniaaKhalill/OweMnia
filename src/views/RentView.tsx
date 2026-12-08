import { ModulePlaceholder } from './ModulePlaceholder';

export function RentView() {
  return (
    <ModulePlaceholder
      icon="building"
      title="Rent"
      subtitle="Every rent obligation and its payment history."
      description="The Rent module will generate each period once, track partial and full payments, and add a matching expense to the Money ledger without double counting."
      bullets={[
        'Multiple rents with weekly, monthly, quarterly or yearly cycles',
        'Paid, pending and partially paid states with history',
        'Additional charges and notes per period',
      ]}
    />
  );
}

export function RentDetailView({ rentId }: { rentId: string }) {
  return (
    <ModulePlaceholder
      icon="building"
      title="Rent details"
      subtitle="Schedule, charges and payments."
      description={`This will show the full payment history for rent ${rentId}. The data model is ready; the detail screen arrives with the Rent module.`}
      bullets={[
        'Generated obligations with due dates',
        'Payment history and outstanding balance',
        'Linked expense entries in the Money ledger',
      ]}
      back={{ href: '#/rent', label: 'All rent' }}
    />
  );
}
