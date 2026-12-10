import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { formatCurrency, toTwoDecimals } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { RecurringItem } from "@/types/budget";

interface RecurringListProps {
  items: RecurringItem[];
  postedIds: Set<string>;
  onPost: (
    item: RecurringItem,
    overrides: { day: number; amount: number },
  ) => void;
}

export function RecurringList({
  items,
  postedIds,
  onPost,
}: RecurringListProps) {
  const [editing, setEditing] = useState<RecurringItem | null>(null);
  const [day, setDay] = useState("");
  const [amount, setAmount] = useState("");

  const sorted = [...items].sort((a, b) => a.dayOfMonth - b.dayOfMonth);

  function openConfirm(item: RecurringItem) {
    setEditing(item);
    setDay(String(item.dayOfMonth));
    setAmount(item.amount.toFixed(2));
  }

  function handleConfirm() {
    if (!editing) return;
    const parsedDay = Number.parseInt(day, 10);
    const parsedAmount = Number.parseFloat(amount);
    if (Number.isNaN(parsedDay) || Number.isNaN(parsedAmount)) return;
    onPost(editing, { day: parsedDay, amount: parsedAmount });
    setEditing(null);
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recurring Bills & Income</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {sorted.map((item) => {
            const posted = postedIds.has(item.id);
            return (
              <div
                key={item.id}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-md border-2 px-3 py-2",
                  item.kind === "deposit"
                    ? [
                        "bg-emerald-500/10",
                        posted ? "border-emerald-500/20" : "border-emerald-500",
                      ]
                    : [
                        "bg-red-500/10",
                        posted ? "border-red-500/20" : "border-red-500",
                      ],
                )}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Day {item.dayOfMonth}
                    {item.category ? ` · ${item.category}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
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
                        variant="secondary"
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
          <DialogHeader>
            <DialogTitle>Confirm {editing?.name}</DialogTitle>
            <DialogDescription>
              Adjust the day or amount if this one varies (e.g. a shifted payday
              or a bill that isn't always the same amount), then confirm.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="recurring-day">Day of month</Label>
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
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={handleConfirm}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
