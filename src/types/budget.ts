/** The three sheet sections a transaction can belong to: Payments, Purchases, or Deposits. */
export type TransactionKind = "payment" | "purchase" | "deposit";

/** One row of activity on a given day of the month. */
export interface Transaction {
  id: string;
  /** Day of month (1-31), matching the sheet's Date column. */
  day: number;
  kind: TransactionKind;
  amount: number;
  description: string;
  /** Category dropdown value, e.g. "Bills", "Groceries". Not set for every row. */
  category?: string;
  /** Mirrors the manual green highlight used for recurring items in the sheet. */
  isRecurring: boolean;
  /** Running balance after this row, read straight from the sheet's own Total column when available. */
  balanceAfter?: number;
}

/** A recurring bill/payment/deposit tracked independently of any single month. */
export interface RecurringItem {
  id: string;
  name: string;
  amount: number;
  kind: TransactionKind;
  category?: string;
  /** Day of month it's expected to post. */
  dayOfMonth: number;
  active?: boolean;
}

export interface MonthSummary {
  month: string;
  startingBalance: number;
  totalPay: number;
  transactions: Transaction[];
  endOfMonthBalance?: number;
  currentBalance?: number;
}
