import { describe, expect, it } from "vitest";
import type { Candle, ChartData } from "@/types/chart";
import { calculateTrade } from "@/lib/game/engine";
import { buildRecap } from "@/lib/game/recap";
import { getDailyStreak } from "@/lib/game/daily";
import { dailyShareText } from "@/lib/share";
import { formatPercent, signedCurrency } from "@/lib/utils";

/** One candle per price, each opening at the previous one. */
function path(prices: number[], start: number): Candle[] {
  return prices.slice(1).map((close, i) => ({
    time: start + i,
    open: prices[i],
    close,
    high: Math.max(prices[i], close),
    low: Math.min(prices[i], close),
  }));
}

function trade(before: number[], after: number[], direction: "long" | "short", leverage = 1) {
  const visibleCandles = path(before, 0);
  const entryPrice = before[before.length - 1];
  const chart: ChartData = {
    asset: { symbol: "TEST", name: "Test", type: "stock" },
    timeframe: "1h",
    visibleCandles,
    hiddenCandles: path([entryPrice, ...after], visibleCandles.length),
  };
  const exitPrice = after[after.length - 1];
  return buildRecap(chart, calculateTrade({ direction, leverage, entryPrice, exitPrice, betAmount: 1000 }));
}

const UP = [80, 84, 88, 92, 96, 100];
const DOWN = [120, 116, 112, 108, 104, 100];

describe("buildRecap", () => {
  it("finds the best and worst points, with leverage", () => {
    const recap = trade(UP, [95, 110, 105], "long", 2);
    expect(recap.best).toMatchObject({ index: 1, price: 110 });
    expect(recap.best.pnlPercent).toBeCloseTo(0.2);
    expect(recap.worst).toMatchObject({ index: 0, price: 95 });
    expect(recap.worst.pnlPercent).toBeCloseTo(-0.1);
  });

  it("mirrors them for shorts, and caps losses at the bet", () => {
    const recap = trade(UP, [115, 95], "short", 10);
    expect(recap.best.price).toBe(95);
    expect(recap.worst.pnlPercent).toBe(-1);
  });

  it("sees the trend that a person would", () => {
    // Climbs, but gives back most of every step
    const climb = Array.from({ length: 15 }, (_, i) => 100 + 0.7 * i + (i % 2 ? 8 : 0));
    expect(trade(climb, [105], "long").trend).toBe("up");
    expect(trade([100, 95, 90, 85, 90, 95, 100], [95], "long").trend).toBe("sideways");
    expect(trade(DOWN, [95], "long").trend).toBe("down");
  });

  it("explains what happened", () => {
    expect(trade(UP, [104, 110], "long").takeaway).toMatch(/almost the whole move/);
    expect(trade(UP, [90, 103], "long").takeaway).toMatch(/down 10.0% along the way/);
    expect(trade(UP, [110, 98], "long").takeaway).toMatch(/up 10.0% on candle 1 before/);
    expect(trade(DOWN, [96, 90], "long").takeaway).toMatch(/against the downtrend/);
    expect(trade(UP, [96, 90], "long").takeaway).toMatch(/uptrend reversed/);
  });
});

describe("daily", () => {
  it("counts consecutive days, allowing for today not being played yet", () => {
    const days = ["2026-03-01", "2026-02-28", "2026-02-27", "2026-02-20"];
    expect(getDailyStreak(days, "2026-03-01")).toBe(3);
    expect(getDailyStreak(days, "2026-03-02")).toBe(3);
    expect(getDailyStreak(days, "2026-03-03")).toBe(0);
  });

  it("signs amounts, without a negative zero", () => {
    expect([12.5, -12.5, 0, -0.004].map(signedCurrency)).toEqual(["+$12.50", "-$12.50", "+$0.00", "+$0.00"]);
    expect([0.1234, -0.05, 0, -0.00001].map(formatPercent)).toEqual(["+12.34%", "-5.00%", "+0.00%", "+0.00%"]);
  });

  it("shares a result without spoilers", () => {
    const trades = [true, false, true, true, true, false, true, true, false, true].map((isWin) => ({ isWin }));
    expect(dailyShareText({ date: "2026-03-01", totalPnl: 312.4, tradesWon: 7, trades }, "https://x.test/daily")).toBe(
      "SwipeTrade Daily 2026-03-01\n7/10 · +$312.40\n🟩🟥🟩🟩🟩\n🟥🟩🟩🟥🟩\nhttps://x.test/daily",
    );
  });
});
