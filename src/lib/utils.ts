import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

// Both round first, so that next to nothing is never "-$0.00" or "-0.00%"
export function signedCurrency(value: number): string {
  const cents = Math.round(value * 100) / 100 || 0;
  return `${cents >= 0 ? "+" : ""}${formatCurrency(cents)}`;
}

export function formatPercent(value: number): string {
  const percent = Math.round(value * 10000) / 100 || 0;
  return `${percent >= 0 ? "+" : ""}${percent.toFixed(2)}%`;
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

/** Decimals needed to show a price: cents for most, more for sub-$1 coins. */
export function getPriceDecimals(price: number): number {
  if (!(price > 0) || price >= 1) return 2;
  return Math.min(8, 3 - Math.floor(Math.log10(price)));
}

export function formatPrice(price: number): string {
  const decimals = getPriceDecimals(price);
  return price.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
