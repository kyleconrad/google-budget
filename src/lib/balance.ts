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

export interface BalanceChange {
  /** An existing entry the change takes away (an edit or move). */
  remove?: Transaction;
  /** The entry the change adds (a new entry, or the edited one's new date and amount). */
  add?: { day: number; kind: Transaction["kind"]; amount: number };
}

function signed(entry: { kind: Transaction["kind"]; amount: number }): number {
  return entry.kind === "deposit" ? entry.amount : -entry.amount;
}

/**
 * The lowest balance from the first affected day onward, optionally with a
 * change applied (an entry added, removed, or moved). Every later balance is
 * shifted by the change, rather than recomputed, so it stays faithful to the
 * sheet's own running totals. That includes recurring items you haven't
 * confirmed yet, which the sheet already counts.
 */
function lowestBalance(
  summary: MonthSummary,
  fromDay: number,
  change: BalanceChange,
): LowestBalance | null {
  const { remove, add } = change;
  const balances = runningBalances(summary);
  const shift = (day: number) =>
    (remove && day >= remove.day ? -signed(remove) : 0) +
    (add && day >= add.day ? signed(add) : 0);

  const ordered = [...summary.transactions]
    .filter((t) => t.id !== remove?.id)
    .sort((a, b) => a.day - b.day || (a.row ?? 0) - (b.row ?? 0));

  let lowest: LowestBalance | null = null;
  const consider = (balance: number, day: number) => {
    if (lowest === null || balance < lowest.balance) lowest = { balance, day };
  };

  if (add) {
    const before = ordered.filter((t) => t.day < add.day).pop();
    const baseline = before
      ? (balances.get(before.id) ?? summary.startingBalance) + shift(before.day)
      : summary.startingBalance;
    consider(baseline + signed(add), add.day);
  }
  for (const t of ordered) {
    if (t.day < fromDay) continue;
    consider(
      (balances.get(t.id) ?? summary.startingBalance) + shift(t.day),
      t.day,
    );
  }
  return lowest;
}

/**
 * The warning to show before applying a change, or null. It fires when the
 * change leaves the balance below the threshold and lower than it already was
 * over the same stretch of the month, so lowering a charge, or editing
 * something unrelated while the balance is already low, doesn't nag.
 */
export function lowBalanceWarning(
  summary: MonthSummary,
  change: BalanceChange,
): LowestBalance | null {
  const days = [change.remove?.day, change.add?.day].filter(
    (d): d is number => d !== undefined,
  );
  if (days.length === 0) return null;
  const fromDay = Math.min(...days);

  const after = lowestBalance(summary, fromDay, change);
  if (after === null || after.balance >= LOW_BALANCE_THRESHOLD) return null;

  const before = lowestBalance(summary, fromDay, {});
  if (before !== null && after.balance >= before.balance) return null;
  return after;
}

/**
 * The balance as of a day once a change is applied (an entry added, removed,
 * or moved): the sheet's own balance after the last remaining row on or
 * before that day, adjusted for the change, plus the added entry.
 */
export function balanceOnDayAfterChange(
  summary: MonthSummary,
  day: number,
  change: BalanceChange,
): number {
  const { remove, add } = change;
  const balances = runningBalances(summary);
  const upTo = [...summary.transactions]
    .filter((t) => t.id !== remove?.id && t.day <= day)
    .sort((a, b) => a.day - b.day || (a.row ?? 0) - (b.row ?? 0))
    .pop();
  const baseline = upTo
    ? (balances.get(upTo.id) ?? summary.startingBalance) -
      (remove && upTo.day >= remove.day ? signed(remove) : 0)
    : summary.startingBalance;
  return baseline + (add ? signed(add) : 0);
}
