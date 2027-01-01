import type { TimeFrame } from "@/types/chart";
import { pickRandom, seededRng, shuffle } from "./random";

const DAILY_SYMBOLS = [
  "BTC", "ETH", "AAPL", "TSLA", "SOL", "GOOGL", "NVDA", "BNB",
  "MSFT", "XRP", "SPY", "AMZN", "META", "AMD", "AVAX",
];
const DAILY_TIMEFRAMES: TimeFrame[] = ["1h", "4h", "1D"];

/** Days change at midnight UTC so that everyone gets the same challenge. */
export function getDailyDate(now = new Date()): string {
  return now.toISOString().split("T")[0];
}

export interface DailyRound {
  symbol: string;
  timeframe: TimeFrame;
  visible: number;
  hidden: number;
}

/** What a round shows, fully determined by date and round (0-based). */
export function getDailyRound(date: string, round: number): DailyRound {
  const symbols = shuffle(DAILY_SYMBOLS, seededRng(`${date}:assets`));
  return {
    symbol: symbols[round % symbols.length],
    timeframe: pickRandom(DAILY_TIMEFRAMES, seededRng(`${date}:${round}:timeframe`)),
    // Gets harder: fewer visible candles and more hidden ones
    visible: Math.max(30, 50 - round * 3),
    hidden: Math.min(30, 15 + round * 2),
  };
}
