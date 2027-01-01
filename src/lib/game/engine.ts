import type { Direction, TradeResult } from "@/types/trade";

interface CalculateTradeParams {
  direction: Direction;
  leverage: number;
  entryPrice: number;
  exitPrice: number;
  betAmount: number;
}

/** Return on the bet if the trade closed at this price. No trade loses more than its bet. */
export function getReturn(
  price: number,
  { entryPrice, direction, leverage }: Pick<CalculateTradeParams, "entryPrice" | "direction" | "leverage">,
): number {
  const change = ((price - entryPrice) / entryPrice) * (direction === "long" ? 1 : -1);
  return Math.max(change * leverage, -1);
}

export function calculateTrade(params: CalculateTradeParams): TradeResult {
  const { direction, leverage, entryPrice, exitPrice, betAmount } = params;

  const pnlPercent = getReturn(exitPrice, params);
  const pnl = betAmount * pnlPercent;

  return {
    direction,
    leverage,
    entryPrice,
    exitPrice,
    betAmount,
    pnl: Math.round(pnl * 100) / 100 || 0, // "|| 0" turns -0 into 0
    pnlPercent,
    isWin: pnl > 0,
  };
}
