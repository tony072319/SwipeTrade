import { describe, expect, it } from "vitest";
import { calculateTrade, getReturn } from "@/lib/game/engine";
import { getDailyRound } from "@/lib/game/daily";
import { formatPrice } from "@/lib/utils";

describe("calculateTrade", () => {
  const base = { entryPrice: 100, exitPrice: 110, betAmount: 1000 };

  it("applies direction and leverage", () => {
    expect(calculateTrade({ ...base, direction: "long", leverage: 2 })).toMatchObject({ pnl: 200, isWin: true });
    expect(calculateTrade({ ...base, direction: "short", leverage: 2 })).toMatchObject({ pnl: -200, isWin: false });
  });

  it("never loses more than the bet", () => {
    const result = calculateTrade({ ...base, exitPrice: 50, direction: "long", leverage: 10 });
    expect(result).toMatchObject({ pnl: -1000, pnlPercent: -1 });
  });

  it("is not a win when it comes to less than a cent", () => {
    const back = { entryPrice: 199.5299072265625, exitPrice: 199.52999877929688, betAmount: 1000 }; // NVDA, same price again
    expect(calculateTrade({ ...back, direction: "long", leverage: 1 })).toMatchObject({ pnl: 0, isWin: false });
  });

  it("is zero, never minus zero, when the price ends where it began", () => {
    expect(calculateTrade({ ...base, exitPrice: 100, direction: "short", leverage: 1 }).pnl).toBe(0);
  });
});

describe("getReturn", () => {
  it("is a gain for a short when the price falls", () => {
    expect(getReturn(98, { entryPrice: 100, direction: "short", leverage: 5 })).toBeCloseTo(0.1);
    expect(getReturn(102, { entryPrice: 100, direction: "short", leverage: 5 })).toBeCloseTo(-0.1);
  });
});

describe("getDailyRound", () => {
  const day = (date: string) => Array.from({ length: 10 }, (_, i) => getDailyRound(date, i));

  it("is the same for everyone, and changes by day", () => {
    expect(day("2026-01-01")).toEqual(day("2026-01-01"));
    expect(day("2026-01-01")).not.toEqual(day("2026-01-02"));
  });

  it("never repeats an asset within a day", () => {
    expect(new Set(day("2026-01-01").map((r) => r.symbol)).size).toBe(10);
  });
});

describe("formatPrice", () => {
  it("keeps enough digits for cheap coins", () => {
    expect(formatPrice(49400.04)).toBe("49,400.04");
    expect(formatPrice(0.0551)).toBe("0.05510");
    expect(formatPrice(0.00000372)).toBe("0.00000372");
  });
});
