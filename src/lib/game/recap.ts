import type { ChartData } from "@/types/chart";
import type { TradeResult } from "@/types/trade";
import { getReturn } from "@/lib/game/engine";
import { detectPatterns, type PatternMatch } from "@/lib/patterns";

/** Patterns older than this many candles say little about the next move */
const RECENT_CANDLES = 10;
const TREND_CANDLES = 20;
/** A trend keeps more than this share of the ground it covers; going back and forth keeps less */
const TREND_MIN_SHARE = 0.35;

export interface RecapPoint {
  /** Index into the hidden candles */
  index: number;
  price: number;
  /** Return on the bet at this point, leverage included */
  pnlPercent: number;
}

export interface RecapSignal {
  name: string;
  type: PatternMatch["type"];
  /** Whether price went the way it pointed; null for neutral patterns */
  worked: boolean | null;
}

export interface TradeRecap {
  best: RecapPoint;
  worst: RecapPoint;
  /** Unix times of the entry and the exit candle */
  from: number;
  to: number;
  signals: RecapSignal[];
  trend: "up" | "down" | "sideways";
  takeaway: string;
}

function getTrend(chart: ChartData): TradeRecap["trend"] {
  const recent = chart.visibleCandles.slice(-TREND_CANDLES);
  const range = Math.max(...recent.map((c) => c.high)) - Math.min(...recent.map((c) => c.low));
  const move = recent[recent.length - 1].close - recent[0].open;
  if (Math.abs(move) <= range * TREND_MIN_SHARE) return "sideways";
  return move > 0 ? "up" : "down";
}

function getTakeaway(
  { isWin, direction, pnlPercent }: TradeResult,
  best: RecapPoint,
  worst: RecapPoint,
  trend: TradeRecap["trend"],
): string {
  const percent = (value: number) => `${(Math.abs(value) * 100).toFixed(1)}%`;
  const withTrend = trend === (direction === "long" ? "up" : "down");

  if (isWin) {
    if (-worst.pnlPercent > pnlPercent) {
      return `It worked out, but you were down ${percent(worst.pnlPercent)} along the way.`;
    }
    if (pnlPercent >= best.pnlPercent * 0.8) return "You caught almost the whole move.";
    if (pnlPercent <= best.pnlPercent * 0.5) {
      return `Good call. At the best point you were up ${percent(best.pnlPercent)}.`;
    }
    return withTrend ? "You went with the trend and it carried on." : "Good read of the chart.";
  }
  if (best.pnlPercent > -pnlPercent) {
    return `You were up ${percent(best.pnlPercent)} on candle ${best.index + 1} before it turned.`;
  }
  if (trend !== "sideways" && !withTrend) return `You traded against the ${trend}trend, and it continued.`;
  if (withTrend) return `The ${trend}trend reversed right after you entered.`;
  return "The market was moving sideways, with no clear trend to follow.";
}

/** Look back at a finished trade: how far it went each way, and what the chart said. */
export function buildRecap(chart: ChartData, result: TradeResult): TradeRecap {
  const isLong = result.direction === "long";
  const points = (pick: "high" | "low"): RecapPoint[] =>
    chart.hiddenCandles.map((c, index) => ({ index, price: c[pick], pnlPercent: getReturn(c[pick], result) }));
  const best = points(isLong ? "high" : "low").reduce((a, b) => (b.pnlPercent > a.pnlPercent ? b : a));
  const worst = points(isLong ? "low" : "high").reduce((a, b) => (b.pnlPercent < a.pnlPercent ? b : a));

  const move = result.exitPrice - result.entryPrice;
  const signals = detectPatterns(chart.visibleCandles)
    .filter((p) => p.index >= chart.visibleCandles.length - RECENT_CANDLES)
    .map(({ name, type }) => ({
      name,
      type,
      worked: type === "neutral" ? null : type === "bullish" ? move > 0 : move < 0,
    }));

  const trend = getTrend(chart);
  return {
    best,
    worst,
    from: chart.visibleCandles[chart.visibleCandles.length - 1].time,
    to: chart.hiddenCandles[chart.hiddenCandles.length - 1].time,
    signals,
    trend,
    takeaway: getTakeaway(result, best, worst, trend),
  };
}
