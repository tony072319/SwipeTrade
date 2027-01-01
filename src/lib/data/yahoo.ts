import type { Candle, TimeFrame } from "@/types/chart";
import { aggregateSessions, cachedCandles, cleanCandles, withRetry } from "./candles";

const INTERVAL_MAP = {
  "1m": "1m",
  "5m": "5m",
  "15m": "15m",
  "1h": "60m",
  "4h": "60m", // fetch hourly, aggregate to 4h
  "1D": "1d",
} as const satisfies Record<TimeFrame, string>;

// Just inside Yahoo's limits: 7 days for 1m, 60 for 5m/15m, 730 for hourly
const LOOKBACK_DAYS: Record<TimeFrame, number> = {
  "1m": 6,
  "5m": 58,
  "15m": 58,
  "1h": 700,
  "4h": 700,
  "1D": 1460,
};

export function fetchYahooCandles(symbol: string, timeframe: TimeFrame): Promise<Candle[]> {
  return cachedCandles(`stock:${symbol}:${timeframe}`, async () => {
    const YahooFinance = (await import("yahoo-finance2")).default;
    const yf = new YahooFinance({ suppressNotices: ["yahooSurvey"] });
    const period1 = new Date(Date.now() - LOOKBACK_DAYS[timeframe] * 24 * 60 * 60 * 1000);

    const result = await withRetry(() =>
      yf.chart(symbol, {
        period1,
        interval: INTERVAL_MAP[timeframe],
        // Pre/post-market candles have no volume and unreliable wicks
        includePrePost: false,
      }),
    );

    const candles = cleanCandles(
      (result.quotes ?? []).flatMap((q) =>
        q.open == null || q.high == null || q.low == null || q.close == null
          ? []
          : [{
              time: Math.floor(q.date.getTime() / 1000),
              open: q.open,
              high: q.high,
              low: q.low,
              close: q.close,
              volume: q.volume ?? undefined,
            }],
      ),
      // Yahoo appends the closing quote as a flat, zero-volume candle
    ).filter((c) => c.volume || c.high !== c.low);

    return timeframe === "4h" ? aggregateSessions(candles, 4) : candles;
  });
}
