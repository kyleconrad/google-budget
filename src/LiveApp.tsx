import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Dashboard } from "@/components/budget/Dashboard";
import type { TransactionChanges } from "@/components/budget/TransactionDialogs";
import { PasscodeGate } from "@/components/PasscodeGate";
import {
  addTransaction as apiAddTransaction,
  confirmRecurring as apiConfirmRecurring,
  deleteTransaction as apiDeleteTransaction,
  editTransaction as apiEditTransaction,
  ApiError,
  fetchCategories,
  fetchConfig,
  fetchRecurring,
  fetchSummary,
  type ApiCategories,
} from "@/lib/api";
import { clearStoredToken, getStoredToken } from "@/lib/authToken";
import type { MonthSummary, RecurringItem, Transaction } from "@/types/budget";

interface LoadedState {
  month: string;
  summary: MonthSummary;
  recurring: RecurringItem[];
  categories: ApiCategories;
}

function AuthenticatedApp({
  token,
  onAuthFailure,
}: {
  token: string;
  onAuthFailure: () => void;
}) {
  const [state, setState] = useState<LoadedState | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const config = await fetchConfig(token);
      const [summary, recurring, categories] = await Promise.all([
        fetchSummary(token, config.currentMonth, config.currentDay),
        fetchRecurring(token, config.currentMonth),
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
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  }

  async function handleAddTransaction(transaction: Omit<Transaction, "id">) {
    try {
      await apiAddTransaction(token, state!.month, transaction);
      toast.success(`Added ${transaction.description}`);
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to add transaction.",
      );
    }
  }

  async function handleEditTransaction(
    transaction: Transaction,
    changes: TransactionChanges,
  ) {
    if (transaction.row === undefined) return;
    try {
      await apiEditTransaction(
        token,
        state!.month,
        {
          kind: transaction.kind,
          row: transaction.row,
          name: transaction.description,
        },
        changes,
      );
      toast.success(`Updated ${transaction.description}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update.");
    }
  }

  async function handleDeleteTransaction(transaction: Transaction) {
    if (transaction.row === undefined) return;
    try {
      await apiDeleteTransaction(token, state!.month, {
        kind: transaction.kind,
        row: transaction.row,
        name: transaction.description,
      });
      toast.success(`Removed ${transaction.description}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove.");
    }
  }

  async function handleConfirmRecurring(
    item: RecurringItem,
    overrides: { day: number; amount: number },
  ) {
    try {
      await apiConfirmRecurring(
        token,
        state!.month,
        item.id,
        item.name,
        overrides,
      );
      toast.success(`Confirmed ${item.name}`);
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to confirm item.",
      );
    }
  }

  const postedIds = new Set(
    state.recurring.filter((item) => item.confirmed).map((item) => item.id),
  );

  return (
    <Dashboard
      monthName={state.month}
      summary={state.summary}
      recurringItems={state.recurring}
      categories={state.categories}
      postedRecurringIds={postedIds}
      onAddTransaction={handleAddTransaction}
      onEditTransaction={handleEditTransaction}
      onDeleteTransaction={handleDeleteTransaction}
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
