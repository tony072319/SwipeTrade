import { describe, expect, it } from "vitest";
import type { Candle } from "@/types/chart";
import { getTrend, getUsualSize, showsSetup, type Setup } from "@/lib/game/setups";

type Row = [open: number, high: number, low: number, close: number];

const toCandles = (rows: Row[]): Candle[] =>
  rows.map(([open, high, low, close], i) => ({ time: i * 3600, open, high, low, close }));

/** One candle per price, each opening where the last one closed. */
const path = (...prices: number[]): Row[] =>
  prices.slice(1).map((close, i) => [prices[i], Math.max(prices[i], close) + 0.5, Math.min(prices[i], close) - 0.5, close]);

/** Evenly from one price to another, without the first one. */
const line = (from: number, to: number, count: number) =>
  Array.from({ length: count }, (_, i) => from + ((to - from) * (i + 1)) / count);

/** Back and forth between two prices. */
const between = (a: number, b: number, count: number) => Array.from({ length: count }, (_, i) => (i % 2 ? b : a));

/** From this candle on, everything trades that much higher. */
const jump = (rows: Row[], from: number, by: number) =>
  rows.map((row, i) => (i < from ? row : (row.map((price) => price + by) as Row)));

const upsideDown = (rows: Row[]) =>
  rows.map(([open, high, low, close]): Row => [200 - open, 200 - low, 200 - high, 200 - close]);

const CLIMB = path(...Array.from({ length: 51 }, (_, i) => 80 + i * 0.6 + (i % 3 === 1 ? 1.5 : 0)));
const RANGE = path(...between(99, 101, 51));
const SWINGS = path(90, ...line(90, 110, 13), ...line(110, 90, 12), ...line(90, 110, 12), ...line(110, 90, 13));
const FALL = path(120, ...line(120, 90, 48));
const ENGULFING: Row[] = [[90, 90.5, 88.5, 89], [88.5, 91.2, 88, 91]];
/** A climb to 110, ten candles back and forth around it, and one more */
const rangeThen = (close: number, away = 1) =>
  path(80, ...line(80, 110, 39), ...between(110 + away, 110 - away, 9), 110, close);
const quietThen = (...prices: number[]) => path(...between(99, 100, 48), ...prices);

/** The setup, what the chart looks like, its candles, and the asset's usual candle size */
type Case = [setup: Setup, looks: string, rows: Row[], usual?: number];

const SHOWN: Case[] = [
  ["trend", "a climb with pullbacks", CLIMB],
  ["reversal", "a strong candle against the trend", [...FALL, ...ENGULFING]],
  ["reversal", "a doji at the end of the trend", [...FALL, [90, 90.5, 88.5, 89], [89, 90.5, 87.5, 89.01]]],
  ["breakout", "a strong candle out of a range", rangeThen(115)],
  ["momentum", "three candles that keep growing", quietThen(101, 103, 106)],
  ["gap", "a gap after a climb", jump(CLIMB, 44, 8)],
  ["volatile", "swings in bigger candles than usual", SWINGS, 0.02],
  ["calm", "a slow climb in smaller candles than usual", CLIMB, 0.04],
];

// Each of these breaks one rule only
const NOT_SHOWN: Case[] = [
  ["trend", "back and forth", RANGE],
  ["trend", "a climb that only just began", path(110, ...line(110, 90, 25), ...line(90, 110, 25))],
  ["trend", "highs that rise above lows that do not", path(
    96, ...[102, 104, 106, 108].flatMap((top) => [...line(96, top, 5), ...line(top, 96, 5)]), ...line(96, 110, 10),
  )],
  ["reversal", "a trend without a signal", path(120, ...line(120, 88, 50))],
  ["reversal", "a signal in the direction of the trend", [...FALL, [90, 91, 89.7, 90.8], [91, 91.2, 88, 88.5]]],
  ["reversal", "a signal that already failed", [...FALL.slice(1), ...ENGULFING, [91, 91.5, 86, 86.5]]],
  ["reversal", "a signal well after the lowest point", [
    ...path(110, ...line(110, 108, 24), ...line(108, 80, 20), ...line(80, 83, 4)), [83, 83.5, 81.5, 82], [81.5, 84.5, 81, 84],
  ]],
  ["reversal", "a signal that already took the trend back", [...FALL, [90, 90.5, 88.5, 89], [88.5, 104, 88, 103.5]]],
  ["reversal", "a crash that undoes a climb", [
    ...CLIMB.slice(0, 47), [108, 108.5, 92, 93], [93, 93.5, 80, 81], [81, 82.1, 76, 82],
  ]],
  ["reversal", "a signal too small to notice", [...FALL, [90, 90.5, 88.5, 89], [89, 89.3, 88.4, 89.01]]],
  ["reversal", "a signal after a small dip in a big climb", [
    ...path(60, ...line(60, 120, 27), ...line(120, 112, 21)), [112, 112.5, 110.5, 111], [110.5, 113.2, 110, 113],
  ]],
  ["breakout", "a range that still holds", [...rangeThen(110).slice(0, 49), [114, 114.5, 110.5, 111]]],
  ["breakout", "a weak candle out of a range", rangeThen(111.8)],
  ["breakout", "no more than a wick out of a range", [...rangeThen(110).slice(0, 49), [108.6, 118, 108.5, 111.4]]],
  ["breakout", "a gap out of a range, and then sellers", jump(rangeThen(105), 49, 12)],
  ["breakout", "a climb without a range", [...CLIMB.slice(1), [110, 116.5, 109.5, 116]]],
  ["breakout", "a range that is not tight", rangeThen(126.5, 6)],
  ["momentum", "a second candle smaller than the first", quietThen(102, 103.5, 106.5)],
  ["momentum", "a third candle smaller than the second", quietThen(101, 104, 106.5)],
  ["momentum", "a red candle among the green ones", [...quietThen(101, 103, 106).slice(0, 49), [107.5, 108, 103.5, 104]]],
  ["momentum", "three candles no bigger than the rest", quietThen(100.8, 101.7, 102.7)],
  ["momentum", "a first candle too small to see", quietThen(100.2, 101.2, 103.5)],
  ["momentum", "growing candles with a gap the other way", jump(quietThen(101, 103, 106), 49, -10)],
  ["gap", "a climb without a gap", CLIMB],
  ["gap", "a big candle without a gap", jump(CLIMB, 44, 8).map((row, i): Row => (i === 44 ? [106, 116, 105.5, row[3]] : row))],
  ["gap", "a gap long ago", jump(CLIMB, 25, 8)],
  ["gap", "a gap after going nowhere", jump(RANGE, 44, 8)],
  ["volatile", "swings of the usual size", SWINGS, 0.03],
  ["volatile", "swings of the usual size and a few long wicks", SWINGS.map(([o, h, l, c], i): Row => [o, i % 5 ? h : h + 12, l, c]), 0.03],
  ["volatile", "big candles that only go one way", path(90, ...line(90, 170, 50)), 0.01],
  ["volatile", "big candles that only turn once", path(120, ...line(120, 80, 30), ...line(80, 105, 20)), 0.01],
  ["calm", "a slow climb in candles not much smaller than usual", CLIMB, 0.0215],
  ["calm", "small candles that go back and forth", RANGE, 0.04],
  ["calm", "a slow climb with one jump", jump(CLIMB, 25, 6), 0.04],
  ["calm", "a fast fall in small candles", [...CLIMB.slice(0, 42), ...path(104, ...line(104, 88, 8))], 0.03],
];

describe("setups", () => {
  for (const [cases, expected] of [[SHOWN, true], [NOT_SHOWN, false]] as const) {
    it.each(cases)(`%s: ${expected} for %s, and for the same upside down`, (setup, _, rows, usual = 0.02) => {
      expect(rows).toHaveLength(50);
      expect(showsSetup(setup, toCandles(rows), usual)).toBe(expected);
      expect(showsSetup(setup, toCandles(upsideDown(rows)), usual)).toBe(expected);
    });
  }

  it("takes the candle in the middle as the usual size, so that a few huge ones do not count", () => {
    const candles = toCandles([[100, 101, 99, 100], [100, 130, 90, 100], [100, 100.5, 99.5, 100]]);
    expect(getUsualSize(candles)).toBeCloseTo(0.02);
  });

  it("tells where a chart is going", () => {
    // Back and forth, ending a little higher
    const wave = path(100, ...line(100, 108, 5), ...line(108, 100, 5), ...line(100, 108, 5), ...line(108, 102, 5));
    expect([CLIMB, upsideDown(CLIMB), wave].map((rows) => getTrend(toCandles(rows)))).toEqual(["up", "down", "sideways"]);
  });
});
