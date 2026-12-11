import type { RecurringItem, Transaction, TransactionKind } from "@/types/budget";

export interface ApiMonthSummary {
  month: string;
  totalPay: number;
  startingBalance: number;
  endOfMonthBalance: number;
  currentBalance: number;
  transactions: Transaction[];
}

export interface ApiCategories {
  Payments: string[];
  Purchases: string[];
}

export interface ApiConfig {
  currentMonth: string;
  currentDay: number;
}

class ApiError extends Error {}

function getBaseUrl(): string {
  const url = import.meta.env.VITE_API_URL;
  if (!url) {
    throw new ApiError("VITE_API_URL is not configured.");
  }
  return url;
}

export function isApiConfigured(): boolean {
  return Boolean(import.meta.env.VITE_API_URL);
}

async function request<T>(
  action: string,
  token: string,
  options: { method?: "GET" | "POST"; params?: Record<string, string>; body?: Record<string, unknown> } = {},
): Promise<T> {
  const { method = "GET", params, body } = options;
  const baseUrl = getBaseUrl();

  let response: Response;
  if (method === "GET") {
    const search = new URLSearchParams({ action, token, ...params });
    response = await fetch(`${baseUrl}?${search.toString()}`);
  } else {
    // text/plain avoids a CORS preflight that Apps Script web apps can't
    // handle (no doOptions support) — the backend still parses it as JSON.
    response = await fetch(baseUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, token, ...body }),
    });
  }

  const payload = (await response.json()) as { ok: boolean; data?: T; error?: string };
  if (!payload.ok) {
    throw new ApiError(payload.error || "Request failed.");
  }
  return payload.data as T;
}

export function fetchConfig(token: string) {
  return request<ApiConfig>("config", token);
}

export function fetchSummary(token: string, month?: string, day?: number) {
  const params: Record<string, string> = {};
  if (month) params.month = month;
  if (day) params.day = String(day);
  return request<ApiMonthSummary>("summary", token, { params });
}

export function fetchCategories(token: string) {
  return request<ApiCategories>("categories", token);
}

export function fetchRecurring(token: string, month?: string) {
  const params: Record<string, string> = {};
  if (month) params.month = month;
  return request<RecurringItem[]>("recurring", token, { params });
}

export function addTransaction(
  token: string,
  month: string | undefined,
  transaction: { day: number; kind: TransactionKind; amount: number; description: string; category?: string },
) {
  return request<{ day: number; balanceAfter: number }>("addTransaction", token, {
    method: "POST",
    body: { month, ...transaction },
  });
}

export function editTransaction(
  token: string,
  month: string | undefined,
  target: { kind: TransactionKind; row: number; name: string },
  changes: {
    day: number;
    amount: number;
    description: string;
    kind: TransactionKind;
    category?: string;
  },
) {
  const { kind: newKind, ...rest } = changes;
  return request<{ day: number; balanceAfter: number }>("editTransaction", token, {
    method: "POST",
    body: { month, ...target, ...rest, newKind, category: rest.category ?? "" },
  });
}

export function deleteTransaction(
  token: string,
  month: string | undefined,
  target: { kind: TransactionKind; row: number; name: string },
) {
  return request<{ day: number; balanceAfter: number }>("deleteTransaction", token, {
    method: "POST",
    body: { month, ...target },
  });
}

export function confirmRecurring(
  token: string,
  month: string | undefined,
  recurringId: string,
  name: string,
  overrides?: { day?: number; amount?: number },
) {
  return request<{ day: number; balanceAfter: number }>("confirmRecurring", token, {
    method: "POST",
    body: { month, recurringId, name, ...overrides },
  });
}

export { ApiError };
