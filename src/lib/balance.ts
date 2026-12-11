import type { MonthSummary, Transaction } from "@/types/budget";

function signedAmount(t: Transaction): number {
  return t.kind === "deposit" ? t.amount : -t.amount;
}

/**
 * Running total after each transaction, in day order. Uses the sheet's own
 * `balanceAfter` when available (real data); falls back to a locally derived
 * running total otherwise (mock data / optimistic local-only rows).
 */
export function runningBalances(summary: MonthSummary): Map<string, number> {
  const sorted = [...summary.transactions].sort((a, b) => a.day - b.day);
  let balance = summary.startingBalance;
  const balances = new Map<string, number>();
  for (const t of sorted) {
    balance += signedAmount(t);
    balances.set(t.id, t.balanceAfter ?? balance);
  }
  return balances;
}

export function currentBalance(summary: MonthSummary): number {
  if (summary.currentBalance !== undefined) {
    return summary.currentBalance;
  }
  return summary.transactions.reduce(
    (total, t) => total + signedAmount(t),
    summary.startingBalance,
  );
}

export function totalMonthlyActivity(summary: MonthSummary): number {
  return currentBalance(summary) - summary.startingBalance;
}

/** The balance you're warned about dropping below. */
export const LOW_BALANCE_THRESHOLD = 2000;

export interface LowestBalance {
  balance: number;
  day: number;
}

/**
 * The lowest balance this month would reach if an entry were added: the
 * balance on its date, and every later row's balance shifted by the same
 * amount. Later rows include recurring items you haven't confirmed yet, since
 * the sheet already counts them.
 */
export function lowestBalanceAfterAdding(
  summary: MonthSummary,
  entry: { day: number; kind: Transaction["kind"]; amount: number },
): LowestBalance {
  const delta = entry.kind === "deposit" ? entry.amount : -entry.amount;
  const balances = runningBalances(summary);
  const ordered = [...summary.transactions].sort(
    (a, b) => a.day - b.day || (a.row ?? 0) - (b.row ?? 0),
  );

  const before = ordered.filter((t) => t.day < entry.day).pop();
  const baseline = before
    ? (balances.get(before.id) ?? summary.startingBalance)
    : summary.startingBalance;

  let lowest: LowestBalance = { balance: baseline + delta, day: entry.day };
  for (const t of ordered) {
    if (t.day < entry.day) continue;
    const balance = (balances.get(t.id) ?? baseline) + delta;
    if (balance < lowest.balance) lowest = { balance, day: t.day };
  }
  return lowest;
}
