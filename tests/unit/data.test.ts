import { afterEach, describe, expect, it, vi } from "vitest";
import type { Candle } from "@/types/chart";
import { aggregateByClock, aggregateSessions, cleanCandles } from "@/lib/data/candles";
import { buildChartData, isGoodWindow, pickDailyChart } from "@/lib/data/chart-picker";
import { fetchCryptoCandles } from "@/lib/data/crypto";
import { findAsset } from "@/lib/data/assets";
import { seededRng } from "@/lib/game/random";

const HOUR = 3600;

function makeCandles(count: number, start = 0, step = HOUR): Candle[] {
  return Array.from({ length: count }, (_, i) => {
    const open = 100 + Math.sin(i / 5) * 10;
    const close = 100 + Math.sin((i + 1) / 5) * 10;
    return {
      time: start + i * step,
      open, close,
      high: Math.max(open, close) + 1,
      low: Math.min(open, close) - 1,
      volume: 10,
    };
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("candles", () => {
  it("never mixes two trading days in a 4h stock candle", () => {
    const monday = makeCandles(7, 14.5 * HOUR);
    const tuesday = makeCandles(7, 86400 + 14.5 * HOUR);
    const result = aggregateSessions([...monday, ...tuesday], 4);
    expect(result.map((c) => c.time)).toEqual([
      monday[0].time, monday[4].time, tuesday[0].time, tuesday[4].time,
    ]);
    expect(result[0]).toMatchObject({ open: monday[0].open, close: monday[3].close, volume: 40 });
    expect(result[1].close).toBe(monday[6].close);
  });

  it("aligns aggregated crypto candles to the clock", () => {
    const result = aggregateByClock(makeCandles(6, 2 * HOUR), 4 * HOUR);
    expect(result.map((c) => c.time)).toEqual([0, 4 * HOUR]);
  });

  it("drops broken rows and duplicates, and sorts", () => {
    const [a, b] = makeCandles(2);
    const broken = { ...b, time: 99999, high: b.low - 1 };
    expect(cleanCandles([b, a, a, broken])).toEqual([a, b]);
  });
});

describe("chart picker", () => {
  const btc = findAsset("BTC")!;

  it("shows the real prices, unmodified and in order", () => {
    const candles = makeCandles(400);
    const chart = buildChartData(btc, "1h", candles, { visible: 50, hidden: 20 });
    const shown = [...chart.warmupCandles!, ...chart.visibleCandles, ...chart.hiddenCandles];
    const first = candles.indexOf(shown[0]);
    expect(shown).toEqual(candles.slice(first, first + shown.length));
    expect(chart.visibleCandles).toHaveLength(50);
    expect(chart.hiddenCandles).toHaveLength(20);
  });

  it("rejects flat windows and extreme spikes", () => {
    const good = makeCandles(70);
    expect(isGoodWindow(good)).toBe(true);
    expect(isGoodWindow(good.map((c) => ({ ...c, close: c.open })))).toBe(false);
    expect(isGoodWindow(good.map((c, i) => (i === 30 ? { ...c, high: 500 } : c)))).toBe(false);
  });

  it("picks the same window for the same seed, even with older history missing", () => {
    const candles = makeCandles(1000);
    const pick = (data: Candle[]) =>
      buildChartData(btc, "1h", data, { rng: seededRng("x"), maxOffset: 500 }).visibleCandles;
    expect(pick(candles)).toEqual(pick(candles.slice(200)));
  });

  it("finds assets under their old tickers", () => {
    expect(findAsset("MATIC")?.symbol).toBe("POL");
    expect(findAsset("SQ")?.symbol).toBe("XYZ");
  });
});

describe("crypto source", () => {
  it("falls back to Coinbase when Binance fails", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      urls.push(url);
      if (url.includes("binance")) return new Response("", { status: 451 });
      // [time, low, high, open, close, volume], newest first
      return Response.json([[3600, 9, 13, 11, 12, 5], [0, 8, 12, 10, 11, 5]]);
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const candles = await fetchCryptoCandles("TEST", "1h");
    expect(candles).toEqual([
      { time: 0, open: 10, high: 12, low: 8, close: 11, volume: 5 },
      { time: 3600, open: 11, high: 13, low: 9, close: 12, volume: 5 },
    ]);
    expect(urls.some((u) => u.includes("coinbase"))).toBe(true);
  });
});

describe("daily challenge data", () => {
  it("never uses candles from the challenge day itself", async () => {
    vi.resetModules();
    const cutoff = Date.parse("2026-01-10T00:00:00Z") / 1000;
    const all = makeCandles(1000, cutoff - 900 * HOUR);
    vi.doMock("@/lib/data/crypto", () => ({ fetchCryptoCandles: async () => all }));
    vi.doMock("@/lib/data/yahoo", () => ({ fetchYahooCandles: async () => all }));
    const picker: { pickDailyChart: typeof pickDailyChart } = await import("@/lib/data/chart-picker");
    for (let round = 0; round < 10; round++) {
      const chart = await picker.pickDailyChart("2026-01-10", round);
      expect(chart.hiddenCandles.at(-1)!.time).toBeLessThan(cutoff);
      expect(await picker.pickDailyChart("2026-01-10", round)).toEqual(chart);
    }
  });
});
