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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ApiCategories } from "@/lib/api";
import {
  balanceOnDayAfterChange,
  lowBalanceWarning,
  type LowestBalance,
} from "@/lib/balance";
import { formatCurrency, formatSigned, toTwoDecimals } from "@/lib/format";
import type {
  MonthSummary,
  Transaction,
  TransactionKind,
} from "@/types/budget";

export interface TransactionChanges {
  day: number;
  amount: number;
  description: string;
  kind: TransactionKind;
  category?: string;
}

interface EditTransactionDialogProps {
  transaction: Transaction | null;
  summary: MonthSummary;
  categories: ApiCategories;
  monthName: string;
  onClose: () => void;
  onSave: (transaction: Transaction, changes: TransactionChanges) => void;
}

export function EditTransactionDialog({
  transaction,
  summary,
  categories,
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
            categories={categories}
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
  categories,
  monthName,
  onClose,
  onSave,
}: {
  transaction: Transaction;
  summary: MonthSummary;
  categories: ApiCategories;
  monthName: string;
  onClose: () => void;
  onSave: (transaction: Transaction, changes: TransactionChanges) => void;
}) {
  const [day, setDay] = useState(String(transaction.day));
  const [amount, setAmount] = useState(transaction.amount.toFixed(2));
  const [description, setDescription] = useState(transaction.description);
  const [kind, setKind] = useState<TransactionKind>(transaction.kind);
  const [category, setCategory] = useState<string | undefined>(
    transaction.category,
  );
  const [lowWarning, setLowWarning] = useState<LowestBalance | null>(null);

  const categoryOptions =
    kind === "payment"
      ? categories.Payments
      : kind === "purchase"
        ? categories.Purchases
        : [];
  // Keep a category the sheet already has, even if it isn't in the list.
  const selectableCategories =
    category && !categoryOptions.includes(category)
      ? [category, ...categoryOptions]
      : categoryOptions;

  function changeKind(next: TransactionKind) {
    setKind(next);
    setCategory(next === transaction.kind ? transaction.category : undefined);
  }

  const parsedDay = Number.parseInt(day, 10);
  const parsedAmount = Number.parseFloat(amount);
  const valid =
    description.trim() !== "" &&
    parsedDay >= 1 &&
    parsedDay <= 31 &&
    parsedAmount > 0 &&
    !Number.isNaN(parsedAmount);

  const preview = valid
    ? balanceOnDayAfterChange(summary, parsedDay, {
        remove: transaction,
        add: { day: parsedDay, kind, amount: parsedAmount },
      })
    : null;

  function handleSave(confirmedLow = false) {
    if (!valid) return;
    if (!confirmedLow) {
      const warning = lowBalanceWarning(summary, {
        remove: transaction,
        add: { day: parsedDay, kind, amount: parsedAmount },
      });
      if (warning) {
        setLowWarning(warning);
        return;
      }
    }
    onSave(transaction, {
      day: parsedDay,
      amount: parsedAmount,
      description: description.trim(),
      kind,
      category: kind === "deposit" ? undefined : category,
    });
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
          Change any detail of this entry. Currently {monthName}{" "}
          {transaction.day}, {formatCurrency(transaction.amount)}.
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4">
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
            <Label htmlFor="edit-type">Type</Label>
            <Select
              value={kind}
              onValueChange={(value) => changeKind(value as TransactionKind)}
            >
              <SelectTrigger id="edit-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="payment">Payment</SelectItem>
                <SelectItem value="purchase">Purchase</SelectItem>
                <SelectItem value="deposit">Deposit</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="edit-description">Description</Label>
          <Input
            id="edit-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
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
          <div className="grid gap-2">
            <Label htmlFor="edit-category">Category</Label>
            <Select
              value={category}
              onValueChange={setCategory}
              disabled={selectableCategories.length === 0}
            >
              <SelectTrigger id="edit-category" className="w-full">
                <SelectValue
                  placeholder={
                    selectableCategories.length ? "Select category" : "N/A"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {selectableCategories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
