import type { Candle } from "@/types/chart";
import { detectPatterns } from "@/lib/patterns";

const TREND_CANDLES = 20;
/** A trend keeps more than this share of the ground it covers; going back and forth keeps less */
const TREND_MIN_SHARE = 0.35;

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const highest = (candles: Candle[]) => Math.max(...candles.map((c) => c.high));
const lowest = (candles: Candle[]) => Math.min(...candles.map((c) => c.low));
const height = (candles: Candle[]) => highest(candles) - lowest(candles);
const body = (c: Candle) => Math.abs(c.close - c.open);
/** Candle size as a share of the price, to compare candles from different years */
const size = (c: Candle) => (c.high - c.low) / c.close;

/** Which way the candles go: 1 up, -1 down, 0 sideways */
function getDirection(candles: Candle[]): number {
  const move = candles[candles.length - 1].close - candles[0].open;
  return Math.abs(move) > height(candles) * TREND_MIN_SHARE ? Math.sign(move) : 0;
}

const getLastDirection = (candles: Candle[]) => getDirection(candles.slice(-TREND_CANDLES));

/** Where a chart is going at its end */
export function getTrend(candles: Candle[]): "up" | "down" | "sideways" {
  const direction = getLastDirection(candles);
  return direction === 0 ? "sideways" : direction > 0 ? "up" : "down";
}

/** How many times price moved over a third of the chart's height one way, then the other */
function countSwings(candles: Candle[]): number {
  const enough = height(candles) * 0.35;
  let high = candles[0].close;
  let low = high;
  let direction = 0;
  let swings = 0;
  for (const { close } of candles) {
    high = Math.max(high, close);
    low = Math.min(low, close);
    if (direction <= 0 && close >= low + enough) {
      direction = 1;
      high = close;
      swings++;
    } else if (direction >= 0 && close <= high - enough) {
      direction = -1;
      low = close;
      swings++;
    }
  }
  return swings;
}

/**
 * What a scenario's charts can show. The rules get the candles the player sees
 * and how big the asset's candles usually are, never where price goes next, so
 * no chart is picked for the way its trade ends.
 */
const SETUPS = {
  /** Highs and lows both keep moving one way, ten candles at a time */
  trend: (candles: Candle[]) => {
    const direction = getLastDirection(candles);
    const recent = candles.slice(-40);
    const tens = [0, 10, 20, 30].map((from) => recent.slice(from, from + 10));
    return tens.slice(1).every((ten, i) =>
      (highest(ten) - highest(tens[i])) * direction > 0 && (lowest(ten) - lowest(tens[i])) * direction > 0);
  },

  /** A clear trend at its furthest point, ending with a candle pattern against it */
  reversal: (candles: Candle[]) => {
    const direction = getLastDirection(candles);
    const trend = candles.slice(-23, -3);
    const move = (trend[trend.length - 1].close - trend[0].open) * direction;
    if (move < height(candles) / 3) return false;

    const recent = candles.slice(-TREND_CANDLES);
    const last = candles.slice(-3);
    if (direction > 0 ? highest(last) < highest(recent) : lowest(last) > lowest(recent)) return false;

    if (height(candles.slice(-1)) < average(recent.map((c) => c.high - c.low))) return false;
    const signal = detectPatterns(candles).find((p) => p.index === candles.length - 1);
    return signal?.type === "neutral" || signal?.type === (direction > 0 ? "bearish" : "bullish");
  },

  /** Ten candles sideways within a quarter of the chart's height, then a strong one out of there */
  breakout: (candles: Candle[]) => {
    const last = candles[candles.length - 1];
    const before = candles.slice(-11, -1);
    if (getDirection(before) !== 0 || height(before) > height(candles) / 4) return false;
    const isOut = last.close > last.open ? last.close > highest(before) : last.close < lowest(before);
    return isOut && body(last) >= 1.5 * average(before.map(body));
  },

  /** Three candles that push price the same way, each with a bigger body than the one before */
  momentum: (candles: Candle[]) => {
    const [before, ...last] = candles.slice(-4);
    const direction = Math.sign(last[0].close - last[0].open);
    const isSameWay = last.every((c, i) =>
      (c.close - c.open) * direction > 0 && (c.close - (last[i - 1] ?? before).close) * direction > 0);
    const [first, second, third] = last.map(body);
    const usual = average(candles.slice(-23, -3).map(body));
    return isSameWay && first >= 0.7 * usual && second > first && third > second && third >= 2 * usual;
  },

  /** A jump between two of the last candles, after a trend */
  gap: (candles: Candle[]) =>
    [-8, -7, -6, -5, -4, -3, -2, -1].some((index) => {
      const before = candles.slice(index - TREND_CANDLES, index);
      const jump = Math.abs(candles[candles.length + index].open - before[before.length - 1].close);
      return jump >= 2 * average(before.map((c) => c.high - c.low)) && getDirection(before) !== 0;
    }),

  /** Bigger candles than the asset usually has, and big swings */
  volatile: (candles: Candle[], usualSize: number) =>
    getUsualSize(candles) >= 1.25 * usualSize && countSwings(candles) >= 3,

  /** Smaller candles than the asset usually has, without jumps, fast moves or big swings */
  calm: (candles: Candle[], usualSize: number) => {
    const steps = candles.slice(1).map((c, i) => Math.max(c.high, candles[i].close) - Math.min(c.low, candles[i].close));
    const fiveCandleMoves = candles.slice(5).map((c, i) => Math.abs(c.close / candles[i].close - 1));
    return getUsualSize(candles) <= 0.85 * usualSize && countSwings(candles) <= 2 &&
      Math.max(...steps) <= 2.5 * average(steps) && Math.max(...fiveCandleMoves) <= 3 * usualSize;
  },
};

export type Setup = keyof typeof SETUPS;

export function showsSetup(setup: Setup, visibleCandles: Candle[], usualSize: number): boolean {
  return SETUPS[setup](visibleCandles, usualSize);
}

/** The size of a typical candle: the one in the middle when sorted by size */
export function getUsualSize(candles: Candle[]): number {
  const sizes = candles.map(size).sort((a, b) => a - b);
  return sizes[Math.floor(sizes.length / 2)];
}
