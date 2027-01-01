"use client";

import { useMemo } from "react";
import type { ChartData } from "@/types/chart";
import type { TradeResult } from "@/types/trade";
import type { ChartMarker } from "@/components/chart/ChartReveal";
import { buildRecap } from "@/lib/game/recap";

/** The review of a finished trade, and the points to mark on its chart. */
export function useRecap(chart: ChartData | null, result: TradeResult | null) {
  return useMemo(() => {
    if (!chart || !result) return { recap: undefined, reviewMarkers: undefined };
    const recap = buildRecap(chart, result);
    const isLong = result.direction === "long";
    const reviewMarkers: ChartMarker[] = [
      { time: recap.to, text: "Exit", kind: result.isWin ? "win" : "loss", above: !isLong },
    ];
    if (recap.best.pnlPercent > 0) {
      reviewMarkers.push({
        time: chart.hiddenCandles[recap.best.index].time,
        text: "Best",
        kind: "best",
        above: isLong,
      });
    }
    return { recap, reviewMarkers };
  }, [chart, result]);
}
