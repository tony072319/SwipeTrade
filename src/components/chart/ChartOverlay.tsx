"use client";

import type { ReactNode } from "react";
import type { Asset, TimeFrame, Candle } from "@/types/chart";
import { TIMEFRAME_LABELS } from "@/lib/data/assets";
import { formatPrice } from "@/lib/utils";
import PatternLabels from "@/components/game/PatternLabels";

interface ChartOverlayProps {
  asset: Asset;
  timeframe: TimeFrame;
  onAssetClick?: () => void;
  candles?: Candle[];
  /** Extra controls, shown below the price row */
  children?: ReactNode;
}

export default function ChartOverlay({
  asset,
  timeframe,
  onAssetClick,
  candles,
  children,
}: ChartOverlayProps) {
  const lastCandle = candles?.[candles.length - 1];
  const firstCandle = candles?.[0];

  return (
    <div className="pointer-events-none absolute left-3 top-3 z-10">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onAssetClick}
            className="pointer-events-auto flex items-center gap-1 rounded-lg bg-surface-secondary/90 px-2.5 py-1.5 backdrop-blur-sm transition-colors hover:bg-surface-tertiary border border-glass-border"
          >
            <span className="text-sm font-black text-text-primary tracking-wide">{asset.symbol}</span>
            <span className="text-[10px] text-text-muted hidden sm:inline">{asset.name}</span>
            <span className="text-text-muted text-[10px]">▾</span>
          </button>
          <span className="rounded-lg bg-surface-secondary/90 px-2 py-1.5 text-[10px] font-bold text-text-secondary backdrop-blur-sm border border-glass-border">
            {TIMEFRAME_LABELS[timeframe]}
          </span>
          <span className={`rounded-lg px-2 py-1.5 text-[9px] font-bold uppercase backdrop-blur-sm border ${
            asset.type === "crypto" ? "bg-accent/10 text-accent border-accent/20" : "bg-surface-secondary/90 text-text-muted border-glass-border"
          }`}>
            {asset.type === "crypto" ? "Crypto" : "Stock"}
          </span>
          {candles && candles.length > 1 && firstCandle && lastCandle && (() => {
            const pctChange = ((lastCandle.close - firstCandle.open) / firstCandle.open) * 100;
            const isUp = pctChange >= 0;
            return (
              <span className={`rounded-lg px-2 py-1.5 text-[10px] font-bold tabular-nums backdrop-blur-sm border ${
                isUp ? "bg-profit/10 text-profit border-profit/20" : "bg-loss/10 text-loss border-loss/20"
              }`}>
                {isUp ? "+" : ""}{pctChange.toFixed(2)}%
              </span>
            );
          })()}
        </div>

        {/* OHLC */}
        {lastCandle && (
          <div className="mt-0.5 flex items-center gap-2 text-[8px] font-mono tabular-nums">
            <span className="text-text-muted">O<span className="text-text-secondary ml-0.5">{formatPrice(lastCandle.open)}</span></span>
            <span className="text-text-muted">H<span className="text-profit ml-0.5">{formatPrice(lastCandle.high)}</span></span>
            <span className="text-text-muted">L<span className="text-loss ml-0.5">{formatPrice(lastCandle.low)}</span></span>
            <span className="text-text-muted">C<span className={`ml-0.5 ${lastCandle.close >= lastCandle.open ? "text-profit" : "text-loss"}`}>{formatPrice(lastCandle.close)}</span></span>
          </div>
        )}

        {children && <div className="pointer-events-auto mt-1.5">{children}</div>}

        {/* Patterns */}
        {candles && candles.length > 10 && (
          <div className="mt-1.5">
            <PatternLabels candles={candles} />
          </div>
        )}
    </div>
  );
}
