const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

/** Signed currency string, e.g. "+$1,200.00" or "-$42.50", for payment/deposit rows. */
export function formatSigned(amount: number, kind: "payment" | "purchase" | "deposit"): string {
  const magnitude = Math.abs(amount);
  const sign = kind === "deposit" ? "+" : "-";
  return `${sign}${formatCurrency(magnitude)}`;
}

/** Formats an amount field's text to exactly two decimals ("6.5" -> "6.50"); leaves empty or invalid text alone. */
export function toTwoDecimals(value: string): string {
  const parsed = Number.parseFloat(value);
  return Number.isNaN(parsed) ? value : parsed.toFixed(2);
}
