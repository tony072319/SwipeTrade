"use client";

import { formatCurrency, cn } from "@/lib/utils";
import { signedCurrency } from "@/lib/share";

interface PortfolioBarProps {
  balance: number;
  totalPnl: number;
  streak?: number;
  flash?: "profit" | "loss" | null;
  onBalanceTap?: () => void;
}

export default function PortfolioBar({
  balance,
  totalPnl,
  streak = 0,
  flash,
  onBalanceTap,
}: PortfolioBarProps) {
  return (
    <div className="flex shrink-0 items-center justify-between border-b border-border bg-surface-secondary/50 px-4 py-3">
      <h1 className="sr-only">Play</h1>
      <button onClick={onBalanceTap} className="flex items-baseline gap-2" title="View quick stats">
        <span
          className={cn(
            "text-lg font-black tabular-nums transition-colors duration-300",
            flash === "profit" ? "text-profit" : flash === "loss" ? "text-loss" : "text-text-primary",
          )}
        >
          {formatCurrency(balance)}
        </span>
        <span className={cn("text-xs font-bold tabular-nums", totalPnl >= 0 ? "text-profit" : "text-loss")}>
          {signedCurrency(totalPnl)}
        </span>
      </button>
      {streak >= 2 && (
        <span className="text-xs font-bold tabular-nums text-text-secondary">🔥 {streak} in a row</span>
      )}
    </div>
  );
}
