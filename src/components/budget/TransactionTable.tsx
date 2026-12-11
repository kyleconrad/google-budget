import { useState } from "react";

import {
  DeleteTransactionDialog,
  EditTransactionDialog,
  type TransactionChanges,
} from "@/components/budget/TransactionDialogs";
import { Badge } from "@/components/ui/badge";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { runningBalances } from "@/lib/balance";
import { formatCurrency, formatSigned } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ApiCategories } from "@/lib/api";
import type { MonthSummary, Transaction } from "@/types/budget";

interface TransactionTableProps {
  monthName: string;
  summary: MonthSummary;
  categories: ApiCategories;
  onEdit: (transaction: Transaction, changes: TransactionChanges) => void;
  onDelete: (transaction: Transaction) => void;
}

const KIND_LABEL: Record<string, string> = {
  payment: "Payment",
  purchase: "Purchase",
  deposit: "Deposit",
};

export function TransactionTable({
  monthName,
  summary,
  categories,
  onEdit,
  onDelete,
}: TransactionTableProps) {
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const balances = runningBalances(summary);
  // Latest day first. Reversing the ascending order keeps same-day rows in a
  // consistent order relative to each other.
  const sorted = [...summary.transactions]
    .sort((a, b) => a.day - b.day)
    .reverse();

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-14">Date</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Category</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead className="text-right">Balance</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((t) => (
            <ContextMenu key={t.id}>
              <ContextMenuTrigger asChild>
                <TableRow
                  className={cn(t.isRecurring && !t.confirmed && "opacity-25")}
                >
                  <TableCell className="tabular-nums">
                    {t.isRecurring ? (
                      <span
                        title="Recurring"
                        className="inline-flex min-w-7 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold text-primary-foreground"
                      >
                        {t.day}
                        <span className="sr-only"> (recurring)</span>
                      </span>
                    ) : (
                      <span className="inline-flex min-w-7 items-center justify-center px-1.5 py-0.5 text-xs text-muted-foreground">
                        {t.day}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{t.description}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {KIND_LABEL[t.kind]}
                  </TableCell>
                  <TableCell>
                    {t.category ? (
                      <Badge variant="secondary">{t.category}</Badge>
                    ) : null}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right tabular-nums",
                      t.kind === "deposit"
                        ? "text-emerald-400"
                        : "text-red-400",
                    )}
                  >
                    {formatSigned(t.amount, t.kind)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCurrency(balances.get(t.id) ?? 0)}
                  </TableCell>
                </TableRow>
              </ContextMenuTrigger>
              <ContextMenuContent>
                <ContextMenuItem onSelect={() => setEditing(t)}>
                  Edit
                </ContextMenuItem>
                <ContextMenuItem
                  variant="destructive"
                  onSelect={() => setDeleting(t)}
                >
                  Remove
                </ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          ))}
          {sorted.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={6}
                className="text-center text-muted-foreground py-8"
              >
                No transactions yet this month.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <EditTransactionDialog
        transaction={editing}
        summary={summary}
        categories={categories}
        monthName={monthName}
        onClose={() => setEditing(null)}
        onSave={(transaction, changes) => {
          setEditing(null);
          onEdit(transaction, changes);
        }}
      />
      <DeleteTransactionDialog
        transaction={deleting}
        monthName={monthName}
        onClose={() => setDeleting(null)}
        onConfirm={(transaction) => {
          setDeleting(null);
          onDelete(transaction);
        }}
      />
    </>
  );
}
