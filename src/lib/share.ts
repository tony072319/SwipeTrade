import { formatCurrency, formatPercent } from "@/lib/utils";
import type { TradeResult } from "@/types/trade";

/** "+$5.00", "-$5.00". Rounds first, so that a fraction of a cent is never "-$0.00". */
export function signedCurrency(value: number): string {
  const cents = Math.round(value * 100) / 100 || 0;
  return `${cents >= 0 ? "+" : ""}${formatCurrency(cents)}`;
}

interface DailySummary {
  date: string;
  totalPnl: number;
  tradesWon: number;
  trades: { isWin: boolean }[];
}

/** Spoiler-free: shows how it went without saying which way any chart moved. */
export function dailyShareText({ date, totalPnl, tradesWon, trades }: DailySummary, url: string): string {
  const squares = trades.map((t) => (t.isWin ? "🟩" : "🟥"));
  return [
    `SwipeTrade Daily ${date}`,
    `${tradesWon}/${trades.length} · ${signedCurrency(totalPnl)}`,
    squares.slice(0, 5).join(""),
    squares.slice(5).join(""),
    url,
  ].filter(Boolean).join("\n");
}

export function tradeShareText(symbol: string, result: TradeResult, url: string): string {
  return [
    `SwipeTrade: ${symbol} ${result.direction} ${result.leverage}x`,
    `${result.isWin ? "🟩" : "🟥"} ${signedCurrency(result.pnl)} (${formatPercent(result.pnlPercent)})`,
    url,
  ].join("\n");
}

export function speedShareText(
  totalPnl: number,
  tradeCount: number,
  winRate: number,
  bestCombo: number,
  url: string,
): string {
  return [
    `SwipeTrade Speed Round: ${tradeCount} trades in 60s`,
    `${signedCurrency(totalPnl)} · ${(winRate * 100).toFixed(0)}% won · best combo ${bestCombo}x`,
    url,
  ].join("\n");
}

/** Open the system share sheet, or copy to the clipboard where there is none. */
export async function shareText(text: string): Promise<"shared" | "copied" | "failed"> {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return "shared"; // closed by the player
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
