"use client";

import { useEffect } from "react";
import type { Asset } from "@/types/chart";
import type { TradeResult as TradeResultType } from "@/types/trade";
import type { TradeRecap } from "@/lib/game/recap";
import { useSettingsStore } from "@/stores/settings-store";
import { signedCurrency, formatPercent, formatPrice, cn } from "@/lib/utils";
import { tradeShareText } from "@/lib/share";
import { playWinSound, playLossSound, playBigWinSound, playStreakSound } from "@/lib/sounds";
import ShareButton from "@/components/game/ShareButton";

const STREAK_SOUNDS = [3, 5, 7, 10];
const BIG_WIN = 0.05;

interface TradeResultProps {
  asset: Asset;
  result: TradeResultType;
  recap: TradeRecap;
  /** Wins in a row, for modes that count them */
  streak?: number;
  onNext: () => void;
  nextLabel?: string;
  onRetry?: () => void;
  /** Off where sharing a trade would give a chart away to others */
  canShare?: boolean;
}

function formatRange(from: number, to: number): string {
  const format = (time: number, year: boolean) =>
    new Date(time * 1000).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: year ? "numeric" : undefined,
      timeZone: "UTC",
    });
  const end = format(to, true);
  if (format(from, true) === end) return end;
  const sameYear = new Date(from * 1000).getUTCFullYear() === new Date(to * 1000).getUTCFullYear();
  return `${format(from, !sameYear)} – ${end}`;
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "profit" | "loss" }) {
  return (
    <div className="rounded-lg bg-surface-tertiary px-2 py-1.5 text-center">
      <p className="text-[9px] uppercase text-text-muted">{label}</p>
      <p className={cn(
        "text-xs font-bold tabular-nums",
        tone === "profit" ? "text-profit" : tone === "loss" ? "text-loss" : "text-text-primary",
      )}>
        {value}
      </p>
    </div>
  );
}

/** Result and review in one. It sits below the chart so that both can be read together. */
export default function TradeResult({
  asset,
  result,
  recap,
  streak = 0,
  onNext,
  nextLabel = "Next Trade",
  onRetry,
  canShare = true,
}: TradeResultProps) {
  const hapticEnabled = useSettingsStore((s) => s.hapticEnabled);
  const { isWin, pnlPercent } = result;

  // Sound and haptic feedback, once per result
  useEffect(() => {
    if (hapticEnabled && navigator.vibrate) navigator.vibrate(isWin ? [50, 30, 50] : [100]);
    if (!isWin) playLossSound();
    else if (pnlPercent > BIG_WIN) playBigWinSound();
    else playWinSound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  useEffect(() => {
    if (!isWin || !STREAK_SOUNDS.includes(streak)) return;
    const t = setTimeout(playStreakSound, 400);
    return () => clearTimeout(t);
  }, [isWin, streak]);

  return (
    <section aria-label="Trade result" className="mx-auto w-full max-w-md animate-fade-in space-y-2.5">
      <div className="flex items-end justify-between">
        <div>
          <p className={cn("text-3xl font-black tabular-nums leading-none", isWin ? "text-profit" : "text-loss")}>
            {signedCurrency(result.pnl)}
          </p>
          <p className="mt-1 text-xs text-text-secondary">
            <b className={isWin ? "text-profit" : "text-loss"}>{formatPercent(pnlPercent)}</b>
            {" · "}{result.direction === "long" ? "Long" : "Short"} {result.leverage}x
            {isWin && streak >= 2 && ` · ${streak} wins in a row`}
          </p>
        </div>
        <div className="text-right text-xs text-text-secondary">
          <p className="tabular-nums">${formatPrice(result.entryPrice)} → ${formatPrice(result.exitPrice)}</p>
          <p className="mt-1 text-text-muted">{formatRange(recap.from, recap.to)}</p>
        </div>
      </div>

      <p className="text-sm font-medium text-text-primary">{recap.takeaway}</p>

      <div className="grid grid-cols-3 gap-1.5">
        <Stat
          label="Best point"
          value={formatPercent(recap.best.pnlPercent)}
          tone={recap.best.pnlPercent > 0 ? "profit" : "loss"}
        />
        <Stat
          label="Worst point"
          value={formatPercent(recap.worst.pnlPercent)}
          tone={recap.worst.pnlPercent < 0 ? "loss" : "profit"}
        />
        <Stat label="Trend before" value={{ up: "Up", down: "Down", sideways: "Sideways" }[recap.trend]} />
      </div>

      {recap.signals.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Patterns before you traded">
          {recap.signals.map((s) => (
            <li
              key={s.name}
              className="rounded-md border border-border bg-surface-tertiary px-2 py-0.5 text-[10px] text-text-secondary"
            >
              {s.name}
              {s.worked !== null && (
                <b className={cn("ml-1", s.worked ? "text-profit" : "text-loss")}>
                  {s.worked ? "worked" : "failed"}
                </b>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        {canShare && (
          <ShareButton
            getText={() => tradeShareText(asset.symbol, result, window.location.origin)}
            className="min-w-24 rounded-xl border border-border bg-surface-tertiary px-4 py-3 text-sm font-bold text-text-secondary transition-all hover:bg-surface-tertiary/80"
          >
            Share
          </ShareButton>
        )}
        {onRetry && (
          <button
            onClick={onRetry}
            className="rounded-xl border border-accent/20 bg-accent/10 px-4 py-3 text-sm font-bold text-accent transition-all hover:bg-accent/20 active:scale-[0.98]"
          >
            Retry
          </button>
        )}
        <button
          onClick={onNext}
          className="flex-1 rounded-xl bg-accent py-3 text-sm font-bold text-white transition-all hover:bg-accent/90 active:scale-[0.98]"
        >
          {nextLabel}
        </button>
      </div>
    </section>
  );
}
