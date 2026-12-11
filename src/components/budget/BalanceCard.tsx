import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { currentBalance, totalMonthlyActivity } from "@/lib/balance";
import { formatCurrency } from "@/lib/format";
import type { MonthSummary } from "@/types/budget";

interface BalanceCardProps {
  summary: MonthSummary;
}

export function BalanceCard({ summary }: BalanceCardProps) {
  const balance = currentBalance(summary);
  const activity = totalMonthlyActivity(summary);
  const activityIsPositive = activity >= 0;

  return (
    <Card>
      <CardHeader>
        <CardDescription>Current Balance</CardDescription>
        <CardTitle className="text-4xl font-semibold tabular-nums">
          {formatCurrency(balance)}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-muted-foreground">
        <div>
          <span className="block text-xs uppercase tracking-wide">
            Starting Balance
          </span>
          <span className="tabular-nums text-foreground">
            {formatCurrency(summary.startingBalance)}
          </span>
        </div>
        <div>
          <span className="block text-xs uppercase tracking-wide">
            Total Pay
          </span>
          <span className="tabular-nums text-foreground">
            {formatCurrency(summary.totalPay)}
          </span>
        </div>
        <div>
          <span className="block text-xs uppercase tracking-wide">
            Monthly Activity
          </span>
          <span
            className={`tabular-nums ${activityIsPositive ? "text-emerald-400" : "text-red-400"}`}
          >
            {activityIsPositive ? "+" : ""}
            {formatCurrency(activity)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
