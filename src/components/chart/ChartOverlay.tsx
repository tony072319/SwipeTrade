"use client";

import type { ReactNode } from "react";
import type { Asset, TimeFrame, Candle } from "@/types/chart";
import { TIMEFRAME_LABELS } from "@/lib/data/assets";
import { formatPercent, cn } from "@/lib/utils";

interface ChartOverlayProps {
  asset: Asset;
  timeframe: TimeFrame;
  /** Makes the asset a button */
  onAssetClick?: () => void;
  /** Makes the timeframe a button */
  onTimeframeClick?: () => void;
  candles?: Candle[];
  /** Shows an Indicators button at the right end */
  onIndicatorsClick?: () => void;
  /** Shown below the row */
  children?: ReactNode;
}

const CHIP = "flex items-center gap-1 rounded-lg border border-glass-border bg-surface-secondary/90 px-2.5 py-1.5 backdrop-blur-sm";

function Chip({ label, onClick, children }: { label: string; onClick?: () => void; children: ReactNode }) {
  if (!onClick) return <span className={CHIP}>{children}</span>;
  return (
    <button onClick={onClick} aria-label={label} className={cn(CHIP, "pointer-events-auto transition-colors hover:bg-surface-tertiary")}>
      {children}
      <span className="text-[10px] text-text-muted">▾</span>
    </button>
  );
}

export default function ChartOverlay({
  asset,
  timeframe,
  onAssetClick,
  onTimeframeClick,
  candles,
  onIndicatorsClick,
  children,
}: ChartOverlayProps) {
  const change = candles?.length
    ? (candles[candles.length - 1].close - candles[0].open) / candles[0].open
    : null;

  return (
    <div className="pointer-events-none absolute inset-x-3 top-2 z-10">
      <div className="flex items-center gap-1.5">
        <Chip label={`Change asset: ${asset.symbol}`} onClick={onAssetClick}>
          <span className="text-sm font-black tracking-wide text-text-primary">{asset.symbol}</span>
        </Chip>
        <Chip label={`Change timeframe: ${TIMEFRAME_LABELS[timeframe]}`} onClick={onTimeframeClick}>
          <span className="text-xs font-bold leading-5 text-text-secondary">{TIMEFRAME_LABELS[timeframe]}</span>
        </Chip>
        {change !== null && (
          <span className={cn("ml-1 text-xs font-bold tabular-nums", change >= 0 ? "text-profit" : "text-loss")}>
            {formatPercent(change)}
          </span>
        )}
        {onIndicatorsClick && (
          <button
            onClick={onIndicatorsClick}
            className={cn(CHIP, "pointer-events-auto ml-auto text-xs font-bold leading-5 text-text-secondary transition-colors hover:bg-surface-tertiary")}
          >
            Indicators
          </button>
        )}
      </div>
      {children && <div className="pointer-events-auto mt-1.5 w-fit">{children}</div>}
    </div>
  );
}
