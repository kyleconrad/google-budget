import { LOW_BALANCE_THRESHOLD } from "@/lib/balance";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

interface BalancePreviewProps {
  /** The balance after the change, or null until there is a valid date and amount. */
  balance: number | null;
  monthName: string;
  day: number;
}

/** The "balance after this change" line in a dialog footer; red below the low-balance threshold. */
export function BalancePreview({
  balance,
  monthName,
  day,
}: BalancePreviewProps) {
  return (
    <p className="text-sm text-muted-foreground">
      {balance === null ? (
        "Enter an amount to preview your balance."
      ) : (
        <>
          Balance on {monthName} {day}:{" "}
          <span
            className={cn(
              "font-medium tabular-nums",
              balance < LOW_BALANCE_THRESHOLD
                ? "text-destructive"
                : "text-foreground",
            )}
          >
            {formatCurrency(balance)}
          </span>
        </>
      )}
    </p>
  );
}
