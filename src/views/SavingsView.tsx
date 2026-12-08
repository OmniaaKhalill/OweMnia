import { ModulePlaceholder } from './ModulePlaceholder';

export function SavingsView() {
  return (
    <ModulePlaceholder
      icon="piggyBank"
      title="Savings"
      subtitle="Goals that grow one contribution at a time."
      description="The Savings module will track multiple goals and their contribution and withdrawal history. Moving money into savings is a transfer, not an expense."
      bullets={[
        'Target amount and optional target date',
        'Contribution and withdrawal history',
        'Progress percentage for every goal',
      ]}
    />
  );
}

export function SavingsDetailView({ goalId }: { goalId: string }) {
  return (
    <ModulePlaceholder
      icon="piggyBank"
      title="Savings goal"
      subtitle="Balance, progress and history."
      description={`This will show the full contribution history for goal ${goalId}. The data model is ready; the detail screen arrives with the Savings module.`}
      bullets={[
        'Current balance against the target',
        'Contribution and withdrawal timeline',
        'Edit or delete the goal safely',
      ]}
      back={{ href: '#/savings', label: 'All goals' }}
    />
  );
}
