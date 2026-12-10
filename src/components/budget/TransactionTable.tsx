import { Badge } from "@/components/ui/badge";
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
import type { MonthSummary } from "@/types/budget";

interface TransactionTableProps {
  summary: MonthSummary;
}

const KIND_LABEL: Record<string, string> = {
  payment: "Payment",
  purchase: "Purchase",
  deposit: "Deposit",
};

export function TransactionTable({ summary }: TransactionTableProps) {
  const balances = runningBalances(summary);
  const sorted = [...summary.transactions].sort((a, b) => a.day - b.day);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-14">Day</TableHead>
          <TableHead>Description</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Category</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="text-right">Balance</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((t) => (
          <TableRow
            key={t.id}
            className={cn(t.isRecurring && "bg-emerald-50 dark:bg-emerald-950/30")}
          >
            <TableCell className="tabular-nums text-muted-foreground">{t.day}</TableCell>
            <TableCell className="font-medium">{t.description}</TableCell>
            <TableCell className="text-muted-foreground">{KIND_LABEL[t.kind]}</TableCell>
            <TableCell>
              {t.category ? <Badge variant="secondary">{t.category}</Badge> : null}
            </TableCell>
            <TableCell
              className={cn(
                "text-right tabular-nums",
                t.kind === "deposit" ? "text-emerald-600" : "text-red-600",
              )}
            >
              {formatSigned(t.amount, t.kind)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatCurrency(balances.get(t.id) ?? 0)}
            </TableCell>
          </TableRow>
        ))}
        {sorted.length === 0 && (
          <TableRow>
            <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
              No transactions yet this month.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
