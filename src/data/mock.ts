import type { ApiCategories } from "@/lib/api";
import type { MonthSummary, RecurringItem } from "@/types/budget";

/**
 * Local development placeholder data.
 * Generic entries only — no real account details belong in source control.
 * Will be replaced by live reads from the Google Sheet via the Apps Script API.
 */
export const mockCategories: ApiCategories = {
  Payments: ["Bills", "Savings", "Repairs", "Medical", "Entertainment"],
  Purchases: ["Groceries", "Gas & Fuel", "Clothing", "Food & Alcohol", "Travel", "Household"],
};

export const recurringItems: RecurringItem[] = [
  { id: "rec-1", name: "Paycheck", amount: 2500, kind: "deposit", dayOfMonth: 4, active: true },
  { id: "rec-2", name: "Paycheck", amount: 2500, kind: "deposit", dayOfMonth: 19, active: true },
  { id: "rec-3", name: "Mortgage", amount: 2000, kind: "payment", category: "Bills", dayOfMonth: 1, active: true },
  { id: "rec-4", name: "Car Payment", amount: 450, kind: "payment", category: "Bills", dayOfMonth: 5, active: true },
  { id: "rec-5", name: "Internet & Utilities", amount: 140, kind: "payment", category: "Bills", dayOfMonth: 3, active: true },
  { id: "rec-6", name: "Phone Bill", amount: 80, kind: "payment", category: "Bills", dayOfMonth: 8, active: true },
  { id: "rec-7", name: "Insurance", amount: 135, kind: "payment", category: "Bills", dayOfMonth: 22, active: true },
  { id: "rec-8", name: "Savings Transfer", amount: 250, kind: "payment", category: "Savings", dayOfMonth: 10, active: true },
];

export const currentMonth: MonthSummary = {
  month: "This Month",
  startingBalance: 12000,
  totalPay: 5000,
  transactions: [
    { id: "t-1", day: 1, kind: "payment", amount: 2000, description: "Mortgage", category: "Bills", isRecurring: true, confirmed: true },
    { id: "t-2", day: 3, kind: "payment", amount: 140, description: "Internet & Utilities", category: "Bills", isRecurring: true, confirmed: true },
    { id: "t-3", day: 4, kind: "deposit", amount: 2500, description: "Paycheck", isRecurring: true, confirmed: true },
    { id: "t-4", day: 5, kind: "payment", amount: 450, description: "Car Payment", category: "Bills", isRecurring: true, confirmed: true },
    { id: "t-5", day: 6, kind: "purchase", amount: 86.42, description: "Groceries", category: "Groceries", isRecurring: false },
    { id: "t-6", day: 8, kind: "payment", amount: 80, description: "Phone Bill", category: "Bills", isRecurring: true },
    { id: "t-7", day: 12, kind: "purchase", amount: 34.1, description: "Dinner out", category: "Food & Alcohol", isRecurring: false },
  ],
};
