import { AddTransactionDialog } from "@/components/budget/AddTransactionDialog";
import { BalanceCard } from "@/components/budget/BalanceCard";
import { RecurringList } from "@/components/budget/RecurringList";
import type { TransactionChanges } from "@/components/budget/TransactionDialogs";
import { TransactionTable } from "@/components/budget/TransactionTable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ApiCategories } from "@/lib/api";
import type { MonthSummary, RecurringItem, Transaction } from "@/types/budget";

const todayFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});

interface DashboardProps {
  /** The month being shown, e.g. "December". */
  monthName: string;
  summary: MonthSummary;
  recurringItems: RecurringItem[];
  categories: ApiCategories;
  postedRecurringIds: Set<string>;
  onAddTransaction: (transaction: Omit<Transaction, "id">) => void;
  onEditTransaction: (
    transaction: Transaction,
    changes: TransactionChanges,
  ) => void;
  onDeleteTransaction: (transaction: Transaction) => void;
  onConfirmRecurring: (
    item: RecurringItem,
    overrides: { day: number; amount: number },
  ) => void;
}

export function Dashboard({
  monthName,
  summary,
  recurringItems,
  categories,
  postedRecurringIds,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onConfirmRecurring,
}: DashboardProps) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">
          {todayFormatter.format(new Date())}
        </h1>
        <AddTransactionDialog
          monthName={monthName}
          summary={summary}
          categories={categories}
          onAdd={onAddTransaction}
        />
      </header>

      <div className="mb-6">
        <BalanceCard summary={summary} />
      </div>

      <Tabs defaultValue="activity" className="gap-4">
        <TabsList variant="line" className="p-0">
          <TabsTrigger value="activity">This Month</TabsTrigger>
          <TabsTrigger value="recurring">Recurring</TabsTrigger>
        </TabsList>
        <TabsContent
          value="activity"
          className="rounded-xl ring-1 ring-foreground/10"
        >
          <TransactionTable
            monthName={monthName}
            summary={summary}
            categories={categories}
            onEdit={onEditTransaction}
            onDelete={onDeleteTransaction}
          />
        </TabsContent>
        <TabsContent value="recurring">
          <RecurringList
            monthName={monthName}
            summary={summary}
            items={recurringItems}
            postedIds={postedRecurringIds}
            onPost={onConfirmRecurring}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
