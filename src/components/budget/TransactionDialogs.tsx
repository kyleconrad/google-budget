import { useState } from "react";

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
import { formatCurrency, formatSigned, toTwoDecimals } from "@/lib/format";
import type { Transaction } from "@/types/budget";

export interface TransactionChanges {
  day: number;
  amount: number;
}

interface EditTransactionDialogProps {
  transaction: Transaction | null;
  monthName: string;
  onClose: () => void;
  onSave: (transaction: Transaction, changes: TransactionChanges) => void;
}

export function EditTransactionDialog({
  transaction,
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
  monthName,
  onClose,
  onSave,
}: {
  transaction: Transaction;
  monthName: string;
  onClose: () => void;
  onSave: (transaction: Transaction, changes: TransactionChanges) => void;
}) {
  const [day, setDay] = useState(String(transaction.day));
  const [amount, setAmount] = useState(transaction.amount.toFixed(2));

  const parsedDay = Number.parseInt(day, 10);
  const parsedAmount = Number.parseFloat(amount);
  const valid =
    parsedDay >= 1 &&
    parsedDay <= 31 &&
    parsedAmount > 0 &&
    !Number.isNaN(parsedAmount);

  function handleSave() {
    if (!valid) return;
    onSave(transaction, { day: parsedDay, amount: parsedAmount });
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
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={!valid}>
          Save
        </Button>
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
