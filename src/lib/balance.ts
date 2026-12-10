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
  return summary.transactions.reduce((total, t) => total + signedAmount(t), summary.startingBalance);
}

export function totalMonthlyActivity(summary: MonthSummary): number {
  return currentBalance(summary) - summary.startingBalance;
}
