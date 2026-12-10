import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Dashboard } from "@/components/budget/Dashboard";
import { PasscodeGate } from "@/components/PasscodeGate";
import {
  addTransaction as apiAddTransaction,
  confirmRecurring as apiConfirmRecurring,
  ApiError,
  fetchCategories,
  fetchConfig,
  fetchRecurring,
  fetchSummary,
  type ApiCategories,
} from "@/lib/api";
import { clearStoredToken, getStoredToken } from "@/lib/authToken";
import type { MonthSummary, RecurringItem, Transaction } from "@/types/budget";

/**
 * Recurring items that already appear this month. Matched by kind + name (not
 * day), since a recurring row can land on a different day than its template -
 * e.g. paychecks follow a biweekly schedule. When several items share a name
 * (two paychecks, two Verizon bills), each recurring-highlighted row in the
 * month covers one of them, earliest template first.
 */
function postedRecurringIds(items: RecurringItem[], transactions: Transaction[]): Set<string> {
  const key = (kind: string, name: string) => `${kind}:${name.toLowerCase()}`;

  const postedCounts = new Map<string, number>();
  for (const t of transactions) {
    if (!t.isRecurring) continue;
    const k = key(t.kind, t.description);
    postedCounts.set(k, (postedCounts.get(k) ?? 0) + 1);
  }

  const posted = new Set<string>();
  const sorted = [...items].sort((a, b) => a.dayOfMonth - b.dayOfMonth);
  for (const item of sorted) {
    const k = key(item.kind, item.name);
    const remaining = postedCounts.get(k) ?? 0;
    if (remaining > 0) {
      posted.add(item.id);
      postedCounts.set(k, remaining - 1);
    }
  }
  return posted;
}

interface LoadedState {
  month: string;
  summary: MonthSummary;
  recurring: RecurringItem[];
  categories: ApiCategories;
}

function AuthenticatedApp({ token, onAuthFailure }: { token: string; onAuthFailure: () => void }) {
  const [state, setState] = useState<LoadedState | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const config = await fetchConfig(token);
      const [summary, recurring, categories] = await Promise.all([
        fetchSummary(token, config.currentMonth, config.currentDay),
        fetchRecurring(token),
        fetchCategories(token),
      ]);
      setState({ month: config.currentMonth, summary, recurring, categories });
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && /token/i.test(err.message)) {
        onAuthFailure();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to load data.");
    }
  }

  useEffect(() => {
    load();
  }, [token]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-center">
        <p className="text-destructive">{error}</p>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading…</div>
    );
  }

  async function handleAddTransaction(transaction: Omit<Transaction, "id">) {
    try {
      await apiAddTransaction(token, state!.month, transaction);
      toast.success(`Added ${transaction.description}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add transaction.");
    }
  }

  async function handleConfirmRecurring(item: RecurringItem, overrides: { day: number; amount: number }) {
    try {
      await apiConfirmRecurring(token, state!.month, item.id, overrides);
      toast.success(`Confirmed ${item.name}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to confirm item.");
    }
  }

  const postedIds = postedRecurringIds(state.recurring, state.summary.transactions);

  return (
    <Dashboard
      summary={state.summary}
      recurringItems={state.recurring}
      categories={state.categories}
      postedRecurringIds={postedIds}
      onAddTransaction={handleAddTransaction}
      onConfirmRecurring={handleConfirmRecurring}
    />
  );
}

/** Live dashboard backed by the Google Sheets Apps Script API, gated behind a passcode. */
export function LiveApp() {
  const [token, setToken] = useState<string | null>(() => getStoredToken());

  if (!token) {
    return <PasscodeGate onAuthenticated={setToken} />;
  }

  return (
    <AuthenticatedApp
      token={token}
      onAuthFailure={() => {
        clearStoredToken();
        setToken(null);
      }}
    />
  );
}
