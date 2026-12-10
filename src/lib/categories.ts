/**
 * Placeholder category list for local development.
 * Once the Google Sheets integration is built, this will be read live from the
 * sheet's own data-validation rule instead of hardcoded here.
 */
export const CATEGORIES = [
  "Bills",
  "Savings",
  "Household",
  "Repairs",
  "Medical",
  "Gas & Fuel",
  "Parking",
  "Groceries",
  "Clothing",
  "Entertainment",
  "Food & Alcohol",
  "Travel",
  "Cash/ATM",
  "Gift/Charity",
] as const;

export type Category = (typeof CATEGORIES)[number];
