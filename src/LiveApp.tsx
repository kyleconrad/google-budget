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

/** True if a transaction matches a recurring item's identity (day + kind + name), regardless of id scheme. */
function matchesRecurring(t: Transaction, item: RecurringItem): boolean {
  return t.day === item.dayOfMonth && t.kind === item.kind && t.description.toLowerCase() === item.name.toLowerCase();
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

  const postedRecurringIds = new Set(
    state.recurring.filter((item) => state.summary.transactions.some((t) => matchesRecurring(t, item))).map((item) => item.id),
  );

  return (
    <Dashboard
      summary={state.summary}
      recurringItems={state.recurring}
      categories={state.categories}
      postedRecurringIds={postedRecurringIds}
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
