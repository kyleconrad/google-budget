import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LOW_BALANCE_THRESHOLD, type LowestBalance } from "@/lib/balance";
import { formatCurrency } from "@/lib/format";

interface LowBalanceWarningProps {
  warning: LowestBalance;
  monthName: string;
  /** What the confirm button finishes, e.g. "Add anyway". */
  confirmLabel: string;
  onBack: () => void;
  onConfirm: () => void;
}

/** The second confirmation shown inside a dialog when a change would take the balance too low. */
export function LowBalanceWarning({
  warning,
  monthName,
  confirmLabel,
  onBack,
  onConfirm,
}: LowBalanceWarningProps) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          Balance would drop below {formatCurrency(LOW_BALANCE_THRESHOLD)}
        </DialogTitle>
        <DialogDescription>
          This would take your balance down to {formatCurrency(warning.balance)}{" "}
          on {monthName} {warning.day}. Continue anyway?
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" onClick={onBack}>
          Go back
        </Button>
        <Button variant="destructive" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </DialogFooter>
    </>
  );
}
