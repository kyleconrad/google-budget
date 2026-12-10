import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import type { RecurringItem } from "@/types/budget";

interface RecurringListProps {
  items: RecurringItem[];
  postedIds: Set<string>;
  onPost: (item: RecurringItem) => void;
}

export function RecurringList({ items, postedIds, onPost }: RecurringListProps) {
  const sorted = [...items].sort((a, b) => a.dayOfMonth - b.dayOfMonth);

  return (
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
              className="flex items-center justify-between gap-3 rounded-md border bg-emerald-50 px-3 py-2 dark:bg-emerald-950/30"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  Day {item.dayOfMonth}
                  {item.category ? ` · ${item.category}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="tabular-nums text-sm">{formatCurrency(item.amount)}</span>
                {posted ? (
                  <Badge variant="outline">Posted</Badge>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => onPost(item)}>
                    Confirm
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
