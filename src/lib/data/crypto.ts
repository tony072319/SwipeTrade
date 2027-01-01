import type { Candle, TimeFrame } from "@/types/chart";
import { aggregateByClock, cachedCandles, cleanCandles, withRetry } from "./candles";

// Both are public market-data endpoints that need no API key.
const BINANCE_URL = "https://data-api.binance.vision/api/v3/klines";
const COINBASE_URL = "https://api.exchange.coinbase.com/products";

const SECONDS: Record<TimeFrame, number> = {
  "1m": 60, "5m": 300, "15m": 900, "1h": 3600, "4h": 4 * 3600, "1D": 86400,
};

const BINANCE_INTERVAL: Record<TimeFrame, string> = {
  "1m": "1m", "5m": "5m", "15m": "15m", "1h": "1h", "4h": "4h", "1D": "1d",
};
const BINANCE_MAX_CANDLES = 1000;

// Coinbase has no 4h candles, so those are built from 1h ones.
const COINBASE_GRANULARITY = { ...SECONDS, "4h": SECONDS["1h"] };
const COINBASE_MAX_CANDLES = 300;
const TIMEOUT_MS = 8000;

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${new URL(url).hostname} returned ${res.status}`);
  return res.json();
}

async function fetchBinance(symbol: string, timeframe: TimeFrame): Promise<Candle[]> {
  const now = Date.now();
  const span = SECONDS[timeframe] * BINANCE_MAX_CANDLES * 1000;
  const pages = await Promise.all(
    [0, 1, 2].map((page) =>
      getJson<[number, string, string, string, string, string][]>(
        `${BINANCE_URL}?symbol=${symbol}USDT&interval=${BINANCE_INTERVAL[timeframe]}&limit=${BINANCE_MAX_CANDLES}&endTime=${now - page * span}`,
      ),
    ),
  );
  return cleanCandles(
    pages.flat().map(([time, open, high, low, close, volume]) => ({
      time: Math.floor(time / 1000),
      open: Number(open),
      high: Number(high),
      low: Number(low),
      close: Number(close),
      volume: Number(volume),
    })),
  );
}

async function fetchCoinbase(symbol: string, timeframe: TimeFrame): Promise<Candle[]> {
  const granularity = COINBASE_GRANULARITY[timeframe];
  const now = Math.floor(Date.now() / 1000);
  const span = granularity * COINBASE_MAX_CANDLES;
  const pages = await Promise.all(
    [0, 1, 2, 3].map((page) => {
      const end = new Date((now - page * span) * 1000).toISOString();
      const start = new Date((now - (page + 1) * span) * 1000).toISOString();
      // Rows are [time, low, high, open, close, volume], newest first
      return getJson<number[][]>(
        `${COINBASE_URL}/${symbol}-USD/candles?granularity=${granularity}&start=${start}&end=${end}`,
      );
    }),
  );
  const candles = cleanCandles(
    pages.flat().map(([time, low, high, open, close, volume]) => ({
      time, open, high, low, close, volume,
    })),
  );
  return timeframe === "4h" ? aggregateByClock(candles, 4 * 3600) : candles;
}

export function fetchCryptoCandles(symbol: string, timeframe: TimeFrame): Promise<Candle[]> {
  return cachedCandles(`crypto:${symbol}:${timeframe}`, async () => {
    try {
      return await withRetry(() => fetchBinance(symbol, timeframe), 1);
    } catch (err) {
      console.warn(`Binance failed for ${symbol} ${timeframe}, trying Coinbase:`, err);
      return withRetry(() => fetchCoinbase(symbol, timeframe), 1);
    }
  });
}
