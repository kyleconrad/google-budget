import { useState } from "react";
import { toast } from "sonner";

import { Dashboard } from "@/components/budget/Dashboard";
import type { TransactionChanges } from "@/components/budget/TransactionDialogs";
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

  function handleEditTransaction(
    transaction: Transaction,
    changes: TransactionChanges,
  ) {
    setSummary((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === transaction.id ? { ...t, ...changes } : t,
      ),
    }));
    toast.success(`Updated ${transaction.description}`);
  }

  function handleDeleteTransaction(transaction: Transaction) {
    setSummary((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== transaction.id),
    }));
    toast.success(`Removed ${transaction.description}`);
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
      onEditTransaction={handleEditTransaction}
      onDeleteTransaction={handleDeleteTransaction}
      onConfirmRecurring={handleConfirmRecurring}
    />
  );
}
