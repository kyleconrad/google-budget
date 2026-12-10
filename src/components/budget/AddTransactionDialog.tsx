import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { toTwoDecimals } from "@/lib/format";
import type { Transaction, TransactionKind } from "@/types/budget";

interface AddTransactionDialogProps {
  categories: ApiCategories;
  onAdd: (transaction: Omit<Transaction, "id">) => void;
}

const today = new Date().getDate();

export function AddTransactionDialog({ categories, onAdd }: AddTransactionDialogProps) {
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(String(today));
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<TransactionKind>("purchase");
  const [category, setCategory] = useState<string | undefined>(undefined);

  const categoryOptions = kind === "payment" ? categories.Payments : kind === "purchase" ? categories.Purchases : [];

  function reset() {
    setDay(String(today));
    setDescription("");
    setAmount("");
    setKind("purchase");
    setCategory(undefined);
  }

  function handleSubmit() {
    const parsedAmount = Number.parseFloat(amount);
    const parsedDay = Number.parseInt(day, 10);
    if (!description.trim() || Number.isNaN(parsedAmount) || Number.isNaN(parsedDay)) {
      return;
    }
    onAdd({
      day: parsedDay,
      kind,
      amount: parsedAmount,
      description: description.trim(),
      category,
      isRecurring: false,
    });
    reset();
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Add Transaction</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Transaction</DialogTitle>
          <DialogDescription>
            Record a one-off bill, purchase, or deposit for this month.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-2">
              <Label htmlFor="tx-day">Date</Label>
              <Input
                id="tx-day"
                type="number"
                min={1}
                max={31}
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="tx-type">Type</Label>
              <Select value={kind} onValueChange={(value) => setKind(value as TransactionKind)}>
                <SelectTrigger id="tx-type" className="w-full">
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
            <Label htmlFor="tx-description">Description</Label>
            <Input
              id="tx-description"
              placeholder="e.g. Electric bill"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-2">
              <Label htmlFor="tx-amount">Amount</Label>
              <Input
                id="tx-amount"
                type="number"
                step="0.01"
                min={0}
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                onBlur={() => setAmount(toTwoDecimals(amount))}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="tx-category">Category</Label>
              <Select
                value={category}
                onValueChange={setCategory}
                disabled={categoryOptions.length === 0}
              >
                <SelectTrigger id="tx-category" className="w-full">
                  <SelectValue placeholder={categoryOptions.length ? "Select category" : "N/A"} />
                </SelectTrigger>
                <SelectContent>
                  {categoryOptions.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
