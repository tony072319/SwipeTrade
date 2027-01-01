"use client";

import { usePortfolioStore } from "@/stores/portfolio-store";
import { useDailyStore } from "@/stores/daily-store";
import { useHydration } from "@/hooks/useHydration";
import { formatCurrency, cn } from "@/lib/utils";

const TOP_TRADES = 5;

export default function RecordsPage() {
  const hydrated = useHydration();
  const { balance, totalTrades, winningTrades, bestStreak, trades } = usePortfolioStore();
  const { pastResults } = useDailyStore();

  if (!hydrated) {
    return (
      <main className="flex min-h-dvh items-center justify-center pb-safe-16">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-text-muted border-t-accent" />
      </main>
    );
  }

  const winRate = totalTrades > 0 ? winningTrades / totalTrades : 0;
  const topTrades = trades
    .filter((t) => t.pnl > 0)
    .sort((a, b) => b.pnl - a.pnl)
    .slice(0, TOP_TRADES);
  const stats = [
    { label: "Balance", value: formatCurrency(balance) },
    { label: "Win Rate", value: `${(winRate * 100).toFixed(0)}%` },
    { label: "Best Streak", value: `${bestStreak}W` },
  ];

  return (
    <main className="min-h-dvh pb-safe-20">
      {/* Header */}
      <div className="border-b border-border px-4 py-4">
        <h1 className="text-xl font-bold">Your Records</h1>
        <p className="mt-0.5 text-xs text-text-muted">{totalTrades} trades played</p>
      </div>

      {/* Stats */}
      <div className="mx-4 mt-4 flex justify-between rounded-2xl border border-accent/20 bg-accent-bg p-4">
        {stats.map((s) => (
          <div key={s.label} className="text-center">
            <p className="text-[9px] uppercase text-text-muted">{s.label}</p>
            <p className="text-sm font-bold tabular-nums">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Best trades */}
      <div className="mt-6 px-4">
        <h2 className="text-sm font-semibold mb-2">Best Trades</h2>
        {topTrades.length === 0 && (
          <p className="text-xs text-text-muted">Your winning trades will show up here.</p>
        )}
        <div className="space-y-2">
          {topTrades.map((t, i) => (
            <div
              key={t.id}
              className="flex items-center justify-between rounded-xl border border-border bg-surface-secondary px-4 py-2.5"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-text-muted">#{i + 1}</span>
                <span className="text-sm font-medium">{t.asset}</span>
                <span className="text-[10px] text-text-muted">
                  {t.timeframe} · {t.direction} · {t.leverage}x
                </span>
              </div>
              <span className="text-sm font-semibold tabular-nums text-profit">
                +{formatCurrency(t.pnl)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Daily challenge history */}
      {pastResults.length > 0 && (
        <div className="mt-6 px-4">
          <h2 className="text-sm font-semibold mb-2">Daily Challenge History</h2>
          <div className="space-y-2">
            {pastResults.slice(0, 5).map((r) => (
              <div
                key={r.date}
                className="flex items-center justify-between rounded-xl border border-border bg-surface-secondary px-4 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium">{r.date}</p>
                  <p className="text-[10px] text-text-muted">
                    {r.tradesWon}/{r.totalTrades} won
                  </p>
                </div>
                <span className={cn(
                  "text-sm font-semibold tabular-nums",
                  r.totalPnl >= 0 ? "text-profit" : "text-loss",
                )}>
                  {r.totalPnl >= 0 ? "+" : ""}{formatCurrency(r.totalPnl)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
