import type { Candle } from "@/types/chart";

/** Combine a group of consecutive candles into one. */
function mergeCandles(chunk: Candle[]): Candle {
  return {
    time: chunk[0].time,
    open: chunk[0].open,
    high: Math.max(...chunk.map((c) => c.high)),
    low: Math.min(...chunk.map((c) => c.low)),
    close: chunk[chunk.length - 1].close,
    volume: chunk.reduce((sum, c) => sum + (c.volume ?? 0), 0),
  };
}

/** Aggregate around-the-clock candles into buckets aligned to the UTC clock. */
export function aggregateByClock(candles: Candle[], bucketSeconds: number): Candle[] {
  const groups = new Map<number, Candle[]>();
  for (const c of candles) {
    const key = Math.floor(c.time / bucketSeconds) * bucketSeconds;
    const group = groups.get(key);
    if (group) group.push(c);
    else groups.set(key, [c]);
  }
  return [...groups].map(([time, chunk]) => ({ ...mergeCandles(chunk), time }));
}

/**
 * Aggregate hourly US stock candles into 4h candles without ever mixing two
 * trading days. A session has 7 hourly candles, so it yields a 4h candle and
 * a shorter one into the close. US hours always fall within one UTC day.
 */
export function aggregateSessions(candles: Candle[], perCandle: number): Candle[] {
  const days = new Map<number, Candle[]>();
  for (const c of candles) {
    const day = Math.floor(c.time / 86400);
    const group = days.get(day);
    if (group) group.push(c);
    else days.set(day, [c]);
  }
  const result: Candle[] = [];
  for (const day of days.values()) {
    for (let i = 0; i < day.length; i += perCandle) {
      result.push(mergeCandles(day.slice(i, i + perCandle)));
    }
  }
  return result;
}

/** Drop unusable rows and duplicates, and return candles oldest first. */
export function cleanCandles(candles: Candle[]): Candle[] {
  const byTime = new Map<number, Candle>();
  for (const c of candles) {
    const prices = [c.open, c.high, c.low, c.close];
    if (!prices.every((p) => Number.isFinite(p) && p > 0)) continue;
    if (c.high < Math.max(c.open, c.close) || c.low > Math.min(c.open, c.close)) continue;
    if (!byTime.has(c.time)) byTime.set(c.time, c);
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

export async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= retries) throw err;
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { data: Promise<Candle[]>; timestamp: number }>();

/** In-memory cache. Concurrent requests for the same key share one fetch. */
export function cachedCandles(key: string, load: () => Promise<Candle[]>): Promise<Candle[]> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.timestamp < CACHE_TTL_MS) return hit.data;

  const data = load().then((candles) => {
    if (candles.length === 0) throw new Error(`No candles returned for ${key}`);
    return candles;
  });
  const entry = { data, timestamp: Date.now() };
  cache.set(key, entry);
  data.catch(() => {
    if (cache.get(key) === entry) cache.delete(key);
  });
  return data;
}
