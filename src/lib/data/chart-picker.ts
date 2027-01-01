import type { Asset, TimeFrame, ChartData, Candle } from "@/types/chart";
import { ALL_ASSETS, TIMEFRAMES_BY_TYPE, findAsset } from "./assets";
import { fetchYahooCandles } from "./yahoo";
import { fetchCryptoCandles } from "./crypto";
import { VISIBLE_CANDLES, HIDDEN_CANDLES } from "@/lib/game/constants";
import { getDailyRound } from "@/lib/game/daily";
import { pickRandom, seededRng, shuffle, type Rng } from "@/lib/game/random";
import type { Scenario } from "@/lib/game/scenarios";
import { getUsualSize, showsSetup, type Setup } from "@/lib/game/setups";

// Candles before the window, so that long indicators such as SMA 200 have data
const WARMUP_CANDLES = 200;
const WINDOW_ATTEMPTS = 20;
// Daily windows are counted back from the challenge date. Keeping them within
// this many candles means they never depend on how far back the API reaches.
const DAILY_MAX_OFFSET = 500;

const TIMEFRAME_WEIGHTS: Record<TimeFrame, number> = {
  "1m": 1, "5m": 2, "15m": 3, "1h": 5, "4h": 6, "1D": 8,
};

function weightedPickTimeframe(timeframes: TimeFrame[]): TimeFrame {
  const totalWeight = timeframes.reduce((sum, tf) => sum + TIMEFRAME_WEIGHTS[tf], 0);
  let r = Math.random() * totalWeight;
  for (const tf of timeframes) {
    r -= TIMEFRAME_WEIGHTS[tf];
    if (r <= 0) return tf;
  }
  return timeframes[timeframes.length - 1];
}

export function fetchCandles(asset: Asset, timeframe: TimeFrame): Promise<Candle[]> {
  return asset.type === "crypto"
    ? fetchCryptoCandles(asset.symbol, timeframe)
    : fetchYahooCandles(asset.symbol, timeframe);
}

/**
 * Whether a window makes a readable chart. Bad windows are skipped rather than
 * repaired: prices shown and used for P&L must be the real ones.
 */
export function isGoodWindow(candles: Candle[]): boolean {
  const closes = candles.map((c) => c.close);
  // Mostly flat, e.g. coins whose price only moves by whole ticks
  const flat = candles.filter((c) => c.open === c.close).length;
  if (flat > candles.length * 0.2) return false;
  if (new Set(closes).size < candles.length * 0.4) return false;

  // Split or bad data
  if (Math.max(...closes) / Math.min(...closes) > 6) return false;

  // A single spike so long that it flattens everything else
  const ranges = candles.map((c) => c.high - c.low).sort((a, b) => a - b);
  const medianRange = ranges[Math.floor(ranges.length / 2)];
  return candles.every((c) => {
    const upper = c.high - Math.max(c.open, c.close);
    const lower = Math.min(c.open, c.close) - c.low;
    return Math.max(upper, lower) <= medianRange * 12;
  });
}

interface WindowOptions {
  visible?: number;
  hidden?: number;
  rng?: Rng;
  /** Furthest the window may end from the newest candle */
  maxOffset?: number;
  /** Fail when no good window is found, instead of showing the last one tried */
  strict?: boolean;
  /** Only windows whose visible candles show this. Fails when there are none */
  setup?: Setup;
}

export function buildChartData(
  asset: Asset,
  timeframe: TimeFrame,
  candles: Candle[],
  { visible = VISIBLE_CANDLES, hidden = HIDDEN_CANDLES, rng = Math.random, maxOffset = Infinity, strict = false, setup }: WindowOptions = {},
): ChartData {
  const needed = visible + hidden;
  if (candles.length < needed) {
    throw new Error(
      `Not enough candles for ${asset.symbol} ${timeframe}: got ${candles.length}, need ${needed}`,
    );
  }

  const offsets = Math.min(candles.length - needed, maxOffset) + 1;
  const isGood = (from: number) => isGoodWindow(candles.slice(from, from + needed));
  let start = 0;
  let found = false;
  if (setup) {
    const usualSize = getUsualSize(candles);
    const starts = Array.from({ length: offsets }, (_, offset) => candles.length - needed - offset)
      .filter((from) => showsSetup(setup, candles.slice(from, from + visible), usualSize) && isGood(from));
    found = starts.length > 0;
    start = pickRandom(starts, rng);
  } else {
    for (let attempt = 0; attempt < WINDOW_ATTEMPTS && !found; attempt++) {
      start = candles.length - needed - Math.floor(rng() * offsets);
      found = isGood(start);
    }
  }
  if (!found && (strict || setup)) {
    throw new Error(`No ${setup ?? "readable"} chart for ${asset.symbol} ${timeframe}`);
  }

  return {
    asset,
    timeframe,
    warmupCandles: candles.slice(Math.max(0, start - WARMUP_CANDLES), start),
    visibleCandles: candles.slice(start, start + visible),
    hiddenCandles: candles.slice(start + visible, start + needed),
  };
}

export async function pickChart(
  asset: Asset,
  timeframe: TimeFrame | null,
  options?: WindowOptions,
): Promise<ChartData> {
  const available = TIMEFRAMES_BY_TYPE[asset.type];
  const tf = timeframe && available.includes(timeframe) ? timeframe : weightedPickTimeframe(available);
  const candles = await fetchCandles(asset, tf);
  // The newest candle may still be forming
  return buildChartData(asset, tf, candles.slice(0, -1), options);
}

export async function pickRandomChart(
  timeframe: TimeFrame | null,
  options?: WindowOptions,
  assets = ALL_ASSETS,
): Promise<ChartData> {
  for (const asset of shuffle(assets).slice(0, 5)) {
    try {
      return await pickChart(asset, timeframe, { ...options, strict: true });
    } catch (error) {
      console.warn(`No chart from ${asset.symbol}:`, error);
    }
  }
  throw new Error("Could not load market data. Please try again.");
}

/** A chart that shows what the scenario is about. */
export async function pickScenarioChart({ id, assets, timeframe, setup }: Scenario): Promise<ChartData> {
  const choices = assets ? ALL_ASSETS.filter((a) => assets.includes(a.symbol)) : ALL_ASSETS;
  try {
    return await pickRandomChart(timeframe, { setup }, choices);
  } catch (error) {
    // Better any chart of these assets than none
    console.warn(`No fitting chart for ${id}:`, error);
    return pickChart(pickRandom(choices), timeframe);
  }
}

/** The same chart for everyone: only candles from before the date are used. */
export async function pickDailyChart(date: string, round: number): Promise<ChartData> {
  const { symbol, timeframe, visible, hidden } = getDailyRound(date, round);
  const asset = findAsset(symbol);
  if (!asset) throw new Error(`Unknown daily asset ${symbol}`);

  const cutoff = Date.parse(`${date}T00:00:00Z`) / 1000;
  const candles = (await fetchCandles(asset, timeframe)).filter((c) => c.time < cutoff);
  return buildChartData(asset, timeframe, candles, {
    visible,
    hidden,
    rng: seededRng(`${date}:${round}:window`),
    maxOffset: DAILY_MAX_OFFSET,
  });
}
