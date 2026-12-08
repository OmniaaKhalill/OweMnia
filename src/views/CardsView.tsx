import { ModulePlaceholder } from './ModulePlaceholder';

export function CardsView() {
  return (
    <ModulePlaceholder
      icon="creditCard"
      title="Cards"
      subtitle="Monthly closing balances, kept simple."
      description="The Cards module will store one closing balance per card and month. It never records purchases, never guesses a statement, and reminds you when a month is missing."
      bullets={[
        'Manual closing balance per card and month',
        'Due date 56 days after the covered month starts',
        'Paid / Not paid toggles and back-filling',
      ]}
    />
  );
}

export function CardDetailView({ cardId }: { cardId: string }) {
  return (
    <ModulePlaceholder
      icon="creditCard"
      title="Card details"
      subtitle="Statements, dues and the secure vault."
      description={`This will show the monthly statements for card ${cardId}, plus a PIN-locked vault for the card number. The encrypted vault never stores your PIN or key.`}
      bullets={[
        'Statement history with paid / unpaid status',
        'Missing-month reminders without automatic entries',
        'PIN-protected card number with auto-lock',
      ]}
      back={{ href: '#/cards', label: 'All cards' }}
    />
  );
}
