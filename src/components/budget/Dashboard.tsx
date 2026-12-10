import { AddTransactionDialog } from "@/components/budget/AddTransactionDialog";
import { BalanceCard } from "@/components/budget/BalanceCard";
import { RecurringList } from "@/components/budget/RecurringList";
import { TransactionTable } from "@/components/budget/TransactionTable";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ApiCategories } from "@/lib/api";
import type { MonthSummary, RecurringItem, Transaction } from "@/types/budget";

interface DashboardProps {
  summary: MonthSummary;
  recurringItems: RecurringItem[];
  categories: ApiCategories;
  postedRecurringIds: Set<string>;
  onAddTransaction: (transaction: Omit<Transaction, "id">) => void;
  onConfirmRecurring: (item: RecurringItem, overrides: { day: number; amount: number }) => void;
}

export function Dashboard({
  summary,
  recurringItems,
  categories,
  postedRecurringIds,
  onAddTransaction,
  onConfirmRecurring,
}: DashboardProps) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Budget</h1>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <AddTransactionDialog categories={categories} onAdd={onAddTransaction} />
        </div>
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
          <RecurringList items={recurringItems} postedIds={postedRecurringIds} onPost={onConfirmRecurring} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
