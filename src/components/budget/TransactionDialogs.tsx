import { useState } from "react";

import { BalancePreview } from "@/components/budget/BalancePreview";
import { LowBalanceWarning } from "@/components/budget/LowBalanceWarning";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  balanceOnDayAfterChange,
  lowBalanceWarning,
  type LowestBalance,
} from "@/lib/balance";
import { formatCurrency, formatSigned, toTwoDecimals } from "@/lib/format";
import type { MonthSummary, Transaction } from "@/types/budget";

export interface TransactionChanges {
  day: number;
  amount: number;
}

interface EditTransactionDialogProps {
  transaction: Transaction | null;
  summary: MonthSummary;
  monthName: string;
  onClose: () => void;
  onSave: (transaction: Transaction, changes: TransactionChanges) => void;
}

export function EditTransactionDialog({
  transaction,
  summary,
  monthName,
  onClose,
  onSave,
}: EditTransactionDialogProps) {
  return (
    <Dialog
      open={transaction !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent>
        {/* Keyed so the fields reset to the new row's values each time it opens. */}
        {transaction && (
          <EditForm
            key={transaction.id}
            transaction={transaction}
            summary={summary}
            monthName={monthName}
            onClose={onClose}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditForm({
  transaction,
  summary,
  monthName,
  onClose,
  onSave,
}: {
  transaction: Transaction;
  summary: MonthSummary;
  monthName: string;
  onClose: () => void;
  onSave: (transaction: Transaction, changes: TransactionChanges) => void;
}) {
  const [day, setDay] = useState(String(transaction.day));
  const [amount, setAmount] = useState(transaction.amount.toFixed(2));
  const [lowWarning, setLowWarning] = useState<LowestBalance | null>(null);

  const parsedDay = Number.parseInt(day, 10);
  const parsedAmount = Number.parseFloat(amount);
  const valid =
    parsedDay >= 1 &&
    parsedDay <= 31 &&
    parsedAmount > 0 &&
    !Number.isNaN(parsedAmount);

  const preview = valid
    ? balanceOnDayAfterChange(summary, parsedDay, {
        remove: transaction,
        add: { day: parsedDay, kind: transaction.kind, amount: parsedAmount },
      })
    : null;

  function handleSave(confirmedLow = false) {
    if (!valid) return;
    if (!confirmedLow) {
      const warning = lowBalanceWarning(summary, {
        remove: transaction,
        add: { day: parsedDay, kind: transaction.kind, amount: parsedAmount },
      });
      if (warning) {
        setLowWarning(warning);
        return;
      }
    }
    onSave(transaction, { day: parsedDay, amount: parsedAmount });
  }

  if (lowWarning) {
    return (
      <LowBalanceWarning
        warning={lowWarning}
        monthName={monthName}
        confirmLabel="Save anyway"
        onBack={() => setLowWarning(null)}
        onConfirm={() => handleSave(true)}
      />
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit {transaction.description}</DialogTitle>
        <DialogDescription>
          Change the date or amount. Currently {monthName} {transaction.day},{" "}
          {formatCurrency(transaction.amount)}.
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-2">
        <div className="grid gap-2">
          <Label htmlFor="edit-day">Date</Label>
          <Input
            id="edit-day"
            type="number"
            min={1}
            max={31}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="edit-amount">Amount</Label>
          <Input
            id="edit-amount"
            type="number"
            step="0.01"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onBlur={() => setAmount(toTwoDecimals(amount))}
          />
        </div>
      </div>
      <DialogFooter className="flex-col sm:flex-row sm:items-center sm:justify-between">
        <BalancePreview
          balance={preview}
          monthName={monthName}
          day={parsedDay}
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => handleSave()} disabled={!valid}>
            Save
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}

interface DeleteTransactionDialogProps {
  transaction: Transaction | null;
  monthName: string;
  onClose: () => void;
  onConfirm: (transaction: Transaction) => void;
}

export function DeleteTransactionDialog({
  transaction,
  monthName,
  onClose,
  onConfirm,
}: DeleteTransactionDialogProps) {
  return (
    <Dialog
      open={transaction !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent>
        {transaction && (
          <>
            <DialogHeader>
              <DialogTitle>Remove {transaction.description}?</DialogTitle>
              <DialogDescription>
                This clears the{" "}
                {formatSigned(transaction.amount, transaction.kind)} entry on{" "}
                {monthName} {transaction.day} from your sheet.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => onConfirm(transaction)}
              >
                Remove
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
