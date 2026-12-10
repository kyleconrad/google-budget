import type { MonthSummary, Transaction } from "@/types/budget";

function signedAmount(t: Transaction): number {
  return t.kind === "deposit" ? t.amount : -t.amount;
}

/** Running total after each transaction, in day order (mirrors the sheet's Total column). */
export function runningBalances(summary: MonthSummary): Map<string, number> {
  const sorted = [...summary.transactions].sort((a, b) => a.day - b.day);
  let balance = summary.startingBalance;
  const balances = new Map<string, number>();
  for (const t of sorted) {
    balance += signedAmount(t);
    balances.set(t.id, balance);
  }
  return balances;
}

export function currentBalance(summary: MonthSummary): number {
  return summary.transactions.reduce((total, t) => total + signedAmount(t), summary.startingBalance);
}

export function totalMonthlyActivity(summary: MonthSummary): number {
  return currentBalance(summary) - summary.startingBalance;
}
