import { afterEach, describe, expect, it, vi } from "vitest";
import type { Candle } from "@/types/chart";
import { aggregateByClock, aggregateSessions, cleanCandles } from "@/lib/data/candles";
import { buildChartData, isGoodWindow, pickDailyChart } from "@/lib/data/chart-picker";
import { fetchCryptoCandles } from "@/lib/data/crypto";
import { ALL_ASSETS, TIMEFRAMES_BY_TYPE, findAsset } from "@/lib/data/assets";
import { seededRng } from "@/lib/game/random";
import { SCENARIOS } from "@/lib/game/scenarios";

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

/** A quiet history, except for three growing candles that end at each of these places. */
function withMomentum(ends: number[]): Candle[] {
  const candles = makeCandles(600);
  for (const end of ends) {
    [2, 4, 8].forEach((size, i) => {
      const { time, open } = candles[end - 2 + i];
      candles[end - 2 + i] = { time, open, close: open + size, high: open + size + 1, low: open - 1, volume: 10 };
    });
  }
  return candles;
}

const BURSTS = [150, 300, 450];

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

  const pickMomentum = (candles: Candle[]) =>
    Array.from({ length: 30 }, (_, i) => {
      const chart = buildChartData(btc, "1h", candles, { setup: "momentum", rng: seededRng(`${i}`) });
      return chart.visibleCandles.at(-1)!.time / HOUR;
    });

  it("picks any of the places that show a setup, whichever way price goes next", () => {
    const candles = withMomentum(BURSTS);
    const picked = pickMomentum(candles);
    expect(new Set(picked)).toEqual(new Set(BURSTS));

    const otherOutcomes = candles.map((c, i) =>
      BURSTS.some((end) => i > end && i <= end + 20)
        ? { ...c, open: 200 - c.open, close: 200 - c.close, high: 200 - c.low, low: 200 - c.high }
        : c,
    );
    expect(pickMomentum(otherOutcomes)).toEqual(picked);
  });

  it("skips a place that shows the setup in unreadable candles", () => {
    const candles = withMomentum(BURSTS).map((c, i) => (i === 280 ? { ...c, high: c.high * 2 } : c));
    expect(new Set(pickMomentum(candles))).toEqual(new Set([150, 450]));
  });

  it("does not pass another chart off as the setup", () => {
    expect(() => buildChartData(btc, "1h", makeCandles(600), { setup: "momentum" })).toThrow("No momentum chart");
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

  it("joins three pages of Binance history", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      const newest = Math.floor(Number(new URL(url).searchParams.get("endTime")) / 1000 / HOUR);
      return Response.json(Array.from({ length: 1000 }, (_, i) => [(newest - i) * HOUR * 1000, "10", "12", "8", "11", "5"]));
    });
    const candles = await fetchCryptoCandles("PAGES", "1h");
    expect(candles).toHaveLength(3000);
    expect(candles.slice(1).every((c, i) => c.time - candles[i].time === HOUR)).toBe(true);
  });
});

describe("daily challenge data", () => {
  const cutoff = Date.parse("2026-01-10T00:00:00Z") / 1000;

  async function pickDay(candles: Candle[]) {
    vi.resetModules();
    vi.doMock("@/lib/data/crypto", () => ({ fetchCryptoCandles: async () => candles }));
    vi.doMock("@/lib/data/yahoo", () => ({ fetchYahooCandles: async () => candles }));
    const picker: { pickDailyChart: typeof pickDailyChart } = await import("@/lib/data/chart-picker");
    return Promise.all(Array.from({ length: 10 }, (_, round) => picker.pickDailyChart("2026-01-10", round)));
  }

  it("never uses candles from the challenge day itself", async () => {
    const charts = await pickDay(makeCandles(1000, cutoff - 900 * HOUR));
    for (const chart of charts) expect(chart.hiddenCandles.at(-1)!.time).toBeLessThan(cutoff);
  });

  it("gives everyone the same charts, also after an update of the game", async () => {
    // If this fails, players with the old and the new version compare scores on different charts
    const charts = await pickDay(makeCandles(1000, cutoff - 900 * HOUR));
    expect(charts.map((c) => [c.asset.symbol, c.timeframe, (c.hiddenCandles.at(-1)!.time - cutoff) / HOUR])).toEqual([
      ["GOOGL", "1D", -407], ["AVAX", "4h", -150], ["SOL", "1h", -24], ["XRP", "1h", -95], ["AAPL", "4h", -196],
      ["NVDA", "1h", -241], ["ETH", "4h", -19], ["META", "1D", -240], ["SPY", "4h", -419], ["AMZN", "1D", -326],
    ]);
  });
});

describe("scenarios", () => {
  async function getScenario(id: string, candles: Candle[]) {
    vi.resetModules();
    vi.doMock("@/lib/data/crypto", () => ({ fetchCryptoCandles: async () => candles }));
    vi.doMock("@/lib/data/yahoo", () => ({ fetchYahooCandles: async () => candles }));
    const { GET } = await import("@/app/api/charts/route");
    const response = await GET(new Request(`http://localhost/api/charts?scenario=${id}`));
    return { status: response.status, data: await response.json() };
  }

  it("answers with a chart that shows the setup", async () => {
    const { status, data } = await getScenario("momentum", withMomentum(BURSTS));
    expect(status).toBe(200);
    expect(data.timeframe).toBe("1h");
    expect(BURSTS).toContain(data.visibleCandles.at(-1).time / HOUR);
  });

  it("compares the candles with the usual size in the asset's own history", async () => {
    const warn = vi.spyOn(console, "warn").mockClear().mockImplementation(() => {});
    const wild = (c: Candle): Candle => ({ ...c, open: c.open * 2 - 100, close: c.close * 2 - 100, high: c.high * 2 - 100, low: c.low * 2 - 100 });
    const { data } = await getScenario("volatile-crypto", makeCandles(600).map((c, i) => (i >= 300 && i < 350 ? wild(c) : c)));
    const shown = data.visibleCandles.map((c: Candle) => c.time / HOUR);
    expect(shown.filter((hour: number) => hour >= 300 && hour < 350).length).toBeGreaterThanOrEqual(25);
    expect(warn).not.toHaveBeenCalled();
  });

  it("stays with the scenario's own assets and says so, when none shows the setup", async () => {
    const warn = vi.spyOn(console, "warn").mockClear().mockImplementation(() => {});
    const { status, data } = await getScenario("gold-safe-haven", makeCandles(600));
    expect(warn.mock.calls.join()).toContain("gold-safe-haven");
    expect(status).toBe(200);
    expect(data).toMatchObject({ asset: { symbol: "GLD" }, timeframe: "1D" });
    expect(data.visibleCandles).toHaveLength(50);
  });

  it("refuses an unknown scenario", async () => {
    expect((await getScenario("nope", makeCandles(600))).status).toBe(400);
  });

  it("only names assets that exist and have its timeframe", () => {
    for (const { id, assets = [], timeframe } of SCENARIOS) {
      for (const symbol of assets) {
        const asset = ALL_ASSETS.find((a) => a.symbol === symbol);
        expect(asset && TIMEFRAMES_BY_TYPE[asset.type], `${symbol} in ${id}`).toContain(timeframe);
      }
    }
  });
});
