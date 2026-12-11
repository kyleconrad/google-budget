import { useState } from "react";

import { BalancePreview } from "@/components/budget/BalancePreview";
import { LowBalanceWarning } from "@/components/budget/LowBalanceWarning";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { formatCurrency, toTwoDecimals } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MonthSummary, RecurringItem } from "@/types/budget";

interface RecurringListProps {
  /** Month name shown with each item's day, e.g. "December". */
  monthName: string;
  summary: MonthSummary;
  items: RecurringItem[];
  postedIds: Set<string>;
  onPost: (
    item: RecurringItem,
    overrides: { day: number; amount: number },
  ) => void;
}

export function RecurringList({
  monthName,
  summary,
  items,
  postedIds,
  onPost,
}: RecurringListProps) {
  const [editing, setEditing] = useState<RecurringItem | null>(null);
  const [day, setDay] = useState("");
  const [amount, setAmount] = useState("");
  const [lowWarning, setLowWarning] = useState<LowestBalance | null>(null);

  const sorted = [...items].sort((a, b) => a.dayOfMonth - b.dayOfMonth);

  function openConfirm(item: RecurringItem) {
    setEditing(item);
    setDay(String(item.dayOfMonth));
    setAmount(item.amount.toFixed(2));
    setLowWarning(null);
  }

  // An item already in the sheet is moved or changed; one the month is
  // missing is added as a new entry.
  function existingEntry(item: RecurringItem) {
    return item.inSheet
      ? summary.transactions.find(
          (t) => t.row !== undefined && `${t.kind}:${t.row}` === item.id,
        )
      : undefined;
  }

  const previewDay = Number.parseInt(day, 10);
  const previewAmount = Number.parseFloat(amount);
  const preview =
    editing && previewDay >= 1 && previewDay <= 31 && previewAmount > 0
      ? balanceOnDayAfterChange(summary, previewDay, {
          remove: existingEntry(editing),
          add: { day: previewDay, kind: editing.kind, amount: previewAmount },
        })
      : null;

  function handleConfirm(confirmedLow = false) {
    if (!editing) return;
    const parsedDay = Number.parseInt(day, 10);
    const parsedAmount = Number.parseFloat(amount);
    if (Number.isNaN(parsedDay) || Number.isNaN(parsedAmount)) return;
    if (!confirmedLow) {
      const warning = lowBalanceWarning(summary, {
        remove: existingEntry(editing),
        add: { day: parsedDay, kind: editing.kind, amount: parsedAmount },
      });
      if (warning) {
        setLowWarning(warning);
        return;
      }
    }
    onPost(editing, { day: parsedDay, amount: parsedAmount });
    setEditing(null);
  }

  return (
    <>
      <Card className="bg-transparent">
        <CardContent className="space-y-2">
          {sorted.map((item) => {
            const posted = postedIds.has(item.id);
            return (
              <div
                key={item.id}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-md border px-4 py-2",
                  item.kind === "deposit"
                    ? posted
                      ? "border-emerald-500/20 bg-emerald-500/5"
                      : "border-emerald-500 bg-emerald-500/10"
                    : posted
                      ? "border-red-500/20 bg-red-500/5"
                      : "border-red-500 bg-red-500/10",
                )}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {monthName} {item.dayOfMonth}
                    {item.category ? ` · ${item.category}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <span className="tabular-nums text-sm">
                    {formatCurrency(item.amount)}
                  </span>
                  <div className="flex w-20 justify-end">
                    {posted ? (
                      <Badge variant="outline" className="bg-border">
                        Posted
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        className="w-full"
                        onClick={() => openConfirm(item)}
                      >
                        Confirm
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent>
          {lowWarning ? (
            <LowBalanceWarning
              warning={lowWarning}
              monthName={monthName}
              confirmLabel="Confirm anyway"
              onBack={() => setLowWarning(null)}
              onConfirm={() => handleConfirm(true)}
            />
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Confirm {editing?.name}</DialogTitle>
                <DialogDescription>
                  Adjust the day or amount if this one varies (e.g. a shifted
                  payday or a bill that isn't always the same amount), then
                  confirm.
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-2">
                  <Label htmlFor="recurring-day">Date</Label>
                  <Input
                    id="recurring-day"
                    type="number"
                    min={1}
                    max={31}
                    value={day}
                    onChange={(e) => setDay(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="recurring-amount">Amount</Label>
                  <Input
                    id="recurring-amount"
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
                  day={previewDay}
                />
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                  <Button onClick={() => handleConfirm()}>Confirm</Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
