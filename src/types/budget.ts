/** The three sheet sections a transaction can belong to: Payments, Purchases, or Deposits. */
export type TransactionKind = "payment" | "purchase" | "deposit";

/** One row of activity on a given day of the month. */
export interface Transaction {
  id: string;
  /** The entry's row in the sheet, used to edit or remove it. Not set for local mock data. */
  row?: number;
  /** Day of month (1-31), matching the sheet's Date column. */
  day: number;
  kind: TransactionKind;
  amount: number;
  description: string;
  /** Category dropdown value, e.g. "Bills", "Groceries". Not set for every row. */
  category?: string;
  /** Mirrors the manual green highlight used for recurring items in the sheet. */
  isRecurring: boolean;
  /** For recurring rows: whether you've confirmed it in the app. Unconfirmed ones are shown faded. */
  confirmed?: boolean;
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
  /** True when the month's sheet already has this row (vs. a BLANK template item the month is missing). */
  inSheet?: boolean;
  /** True once you've confirmed it in the app (recorded as a cell note in the sheet). */
  confirmed?: boolean;
}

export interface MonthSummary {
  month: string;
  startingBalance: number;
  totalPay: number;
  transactions: Transaction[];
  endOfMonthBalance?: number;
  currentBalance?: number;
}
