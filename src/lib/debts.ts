import { Expense, TripDetails, expenseShare } from '@/data/storage';

export type MemberBalance = {
  /** Profile id. Display names are resolved by the UI. */
  id: string;
  paid: number;
  share: number;
  net: number;
};

export type Settlement = {
  fromId: string;
  toId: string;
  amount: number;
};

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Positive balance means the person is owed money, negative means they owe.
 * Expenses can be paid by someone who has already been removed from the trip,
 * so every payer and every split participant is included in the map.
 */
export const computeBalances = (
  participantIds: string[],
  expenses: Expense[],
): MemberBalance[] => {
  const map = new Map<string, MemberBalance>();

  const ensure = (id: string) => {
    let entry = map.get(id);
    if (!entry) {
      entry = { id, paid: 0, share: 0, net: 0 };
      map.set(id, entry);
    }
    return entry;
  };

  participantIds.forEach(ensure);

  expenses.forEach((expense) => {
    if (expense.amount <= 0) return;
    ensure(expense.payer).paid += expense.amount;

    if (expense.participants.length === 0) return;
    const share = expenseShare(expense);
    expense.participants.forEach((participant) => {
      ensure(participant).share += share;
    });
  });

  return Array.from(map.values())
    .map((entry) => ({
      ...entry,
      paid: round(entry.paid),
      share: round(entry.share),
      net: round(entry.paid - entry.share),
    }))
    .sort((a, b) => b.net - a.net);
};

/**
 * Greedy debt simplification: largest debtor always pays the largest creditor.
 * Produces at most n - 1 transactions, which is the minimum for most real groups.
 */
export const minimizeDebts = (balances: MemberBalance[]): Settlement[] => {
  const creditors = balances
    .filter((balance) => balance.net > 0.009)
    .map((balance) => ({ id: balance.id, amount: round(balance.net) }))
    .sort((a, b) => b.amount - a.amount);

  const debtors = balances
    .filter((balance) => balance.net < -0.009)
    .map((balance) => ({ id: balance.id, amount: round(-balance.net) }))
    .sort((a, b) => b.amount - a.amount);

  const settlements: Settlement[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const amount = round(Math.min(debtor.amount, creditor.amount));

    if (amount > 0.009) {
      settlements.push({ fromId: debtor.id, toId: creditor.id, amount });
    }

    debtor.amount = round(debtor.amount - amount);
    creditor.amount = round(creditor.amount - amount);

    if (debtor.amount < 0.01) debtorIndex += 1;
    if (creditor.amount < 0.01) creditorIndex += 1;
  }

  return settlements;
};

export const tripTotal = (details: TripDetails | undefined) =>
  details ? details.expenses.reduce((sum, expense) => sum + expense.amount, 0) : 0;

export const naiveTransactionCount = (balances: MemberBalance[]) => {
  const creditors = balances.filter((balance) => balance.net > 0.009).length;
  const debtors = balances.filter((balance) => balance.net < -0.009).length;
  return Math.max(0, Math.min(creditors, debtors) * 2 - (creditors === debtors ? 1 : 0));
};
