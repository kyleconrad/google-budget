import { useState } from "react";
import { toast } from "sonner";

import { AddTransactionDialog } from "@/components/budget/AddTransactionDialog";
import { BalanceCard } from "@/components/budget/BalanceCard";
import { RecurringList } from "@/components/budget/RecurringList";
import { TransactionTable } from "@/components/budget/TransactionTable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { currentMonth, recurringItems } from "@/data/mock";
import type { MonthSummary, RecurringItem, Transaction } from "@/types/budget";

function withNewTransaction(summary: MonthSummary, transaction: Omit<Transaction, "id">): MonthSummary {
  const id = `t-${crypto.randomUUID()}`;
  return {
    ...summary,
    transactions: [...summary.transactions, { ...transaction, id }],
  };
}

function App() {
  const [summary, setSummary] = useState<MonthSummary>(currentMonth);
  const [postedRecurringIds, setPostedRecurringIds] = useState<Set<string>>(new Set());

  function handleAddTransaction(transaction: Omit<Transaction, "id">) {
    setSummary((prev) => withNewTransaction(prev, transaction));
    toast.success(`Added ${transaction.description}`);
  }

  function handlePostRecurring(item: RecurringItem) {
    setSummary((prev) =>
      withNewTransaction(prev, {
        day: item.dayOfMonth,
        kind: item.kind,
        amount: item.amount,
        description: item.name,
        category: item.category,
        isRecurring: true,
      }),
    );
    setPostedRecurringIds((prev) => new Set(prev).add(item.id));
    toast.success(`Confirmed ${item.name}`);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Budget</h1>
        <AddTransactionDialog onAdd={handleAddTransaction} />
      </header>

      <div className="mb-6">
        <BalanceCard summary={summary} />
      </div>

      <Tabs defaultValue="activity">
        <TabsList>
          <TabsTrigger value="activity">This Month</TabsTrigger>
          <TabsTrigger value="recurring">Recurring</TabsTrigger>
        </TabsList>
        <TabsContent value="activity" className="rounded-md border">
          <TransactionTable summary={summary} />
        </TabsContent>
        <TabsContent value="recurring">
          <RecurringList
            items={recurringItems}
            postedIds={postedRecurringIds}
            onPost={handlePostRecurring}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default App;
