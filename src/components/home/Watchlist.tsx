"use client";

import { useRef, useEffect } from "react";
import { useCanvasColors } from "@/hooks/useCanvasColors";
import { useQuotes } from "@/hooks/useQuotes";
import { formatPercent, formatPrice, cn } from "@/lib/utils";

const WATCHLIST_SIZE = 8;

function MiniSparkline({ data }: { data: number[] }) {
  const isUp = data[data.length - 1] >= data[0];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colors = useCanvasColors();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;

    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.strokeStyle = isUp ? colors.profit : colors.loss;
    ctx.lineWidth = 1.5;

    data.forEach((val, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((val - min) / range) * (h - 4) - 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.stroke();
  }, [data, isUp, colors]);

  return <canvas ref={canvasRef} width={60} height={24} className="opacity-80" />;
}

export default function Watchlist() {
  const assets = useQuotes();

  if (assets?.length === 0) return null; // quotes unavailable

  return (
    <div className="border-t border-border px-6 py-8">
      <h2 className="text-center text-lg font-bold mb-1">Market Watch</h2>
      <p className="text-center text-[10px] text-text-muted mb-4">Popular assets you can trade: 20-day trend and daily change</p>

      <div className="max-w-sm mx-auto space-y-1">
        {!assets && Array.from({ length: WATCHLIST_SIZE }, (_, i) => (
          <div key={i} className="h-11 animate-pulse rounded-lg border border-border/50 bg-surface-secondary/30" />
        ))}
        {assets?.slice(0, WATCHLIST_SIZE).map((asset) => {
          const isUp = asset.change >= 0;
          return (
            <div
              key={asset.symbol}
              className="flex items-center justify-between rounded-lg border border-border/50 bg-surface-secondary/30 px-3 py-2 hover:bg-surface-secondary/60 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div>
                  <p className="text-xs font-bold text-text-primary">{asset.symbol}</p>
                  <p className="text-[9px] text-text-muted truncate">{asset.name}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <MiniSparkline data={asset.sparkline} />
                <div className="text-right min-w-[4.5rem]">
                  <p className="text-xs font-mono font-bold tabular-nums text-text-primary">
                    ${formatPrice(asset.price)}
                  </p>
                  <p className={cn(
                    "text-[9px] font-bold tabular-nums",
                    isUp ? "text-profit" : "text-loss",
                  )}>
                    {formatPercent(asset.change / 100)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
