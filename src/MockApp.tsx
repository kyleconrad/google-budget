import { useState } from "react";
import { toast } from "sonner";

import { Dashboard } from "@/components/budget/Dashboard";
import { currentMonth, mockCategories, recurringItems } from "@/data/mock";
import type { MonthSummary, RecurringItem, Transaction } from "@/types/budget";

function withNewTransaction(
  summary: MonthSummary,
  transaction: Omit<Transaction, "id">,
): MonthSummary {
  const id = `t-${crypto.randomUUID()}`;
  return {
    ...summary,
    transactions: [...summary.transactions, { ...transaction, id }],
  };
}

/** Dev-mode dashboard backed by local mock data, used when VITE_API_URL isn't configured. */
export function MockApp() {
  const [summary, setSummary] = useState<MonthSummary>(currentMonth);
  const [postedRecurringIds, setPostedRecurringIds] = useState<Set<string>>(
    new Set(),
  );

  function handleAddTransaction(transaction: Omit<Transaction, "id">) {
    setSummary((prev) => withNewTransaction(prev, transaction));
    toast.success(`Added ${transaction.description}`);
  }

  function handleConfirmRecurring(
    item: RecurringItem,
    overrides: { day: number; amount: number },
  ) {
    setSummary((prev) =>
      withNewTransaction(prev, {
        day: overrides.day,
        kind: item.kind,
        amount: overrides.amount,
        description: item.name,
        category: item.category,
        isRecurring: true,
      }),
    );
    setPostedRecurringIds((prev) => new Set(prev).add(item.id));
    toast.success(`Confirmed ${item.name}`);
  }

  return (
    <Dashboard
      monthName={new Intl.DateTimeFormat("en-US", { month: "long" }).format(
        new Date(),
      )}
      summary={summary}
      recurringItems={recurringItems}
      categories={mockCategories}
      postedRecurringIds={postedRecurringIds}
      onAddTransaction={handleAddTransaction}
      onConfirmRecurring={handleConfirmRecurring}
    />
  );
}
