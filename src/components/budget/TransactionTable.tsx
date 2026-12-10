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
import type { MonthSummary, TransactionKind } from "@/types/budget";

interface TransactionTableProps {
  summary: MonthSummary;
}

const KIND_LABEL: Record<string, string> = {
  payment: "Payment",
  purchase: "Purchase",
  deposit: "Deposit",
};

const ROW_TONE: Record<TransactionKind, string> = {
  deposit: "bg-emerald-500/10 hover:bg-emerald-500/15",
  payment: "bg-red-500/10 hover:bg-red-500/15",
  purchase: "bg-red-500/10 hover:bg-red-500/15",
};

export function TransactionTable({ summary }: TransactionTableProps) {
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
            <TableRow key={t.id} className={ROW_TONE[t.kind]}>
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
                  t.kind === "deposit" ? "text-emerald-400" : "text-red-400",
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
      <p className="px-3 py-2 text-xs text-muted-foreground">
        Highlighted days are recurring items.
      </p>
    </>
  );
}
