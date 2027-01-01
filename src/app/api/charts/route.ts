import { NextResponse } from "next/server";
import { pickChart, pickDailyChart, pickRandomChart, pickScenarioChart } from "@/lib/data/chart-picker";
import { findAsset } from "@/lib/data/assets";
import { getDailyDate } from "@/lib/game/daily";
import { DAILY_CHALLENGE_COUNT } from "@/lib/game/constants";
import { SCENARIOS } from "@/lib/game/scenarios";
import type { TimeFrame } from "@/types/chart";

export const dynamic = "force-dynamic";

const VALID_TIMEFRAMES: TimeFrame[] = ["1m", "5m", "15m", "1h", "4h", "1D"];

function readCount(value: string | null, min: number, max: number): number | undefined {
  const n = parseInt(value ?? "", 10);
  return Number.isNaN(n) ? undefined : Math.min(Math.max(n, min), max);
}

function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  try {
    const daily = searchParams.get("daily");
    if (daily) {
      // Yesterday stays playable for anyone who started before midnight
      const yesterday = getDailyDate(new Date(Date.now() - 24 * 60 * 60 * 1000));
      if (daily !== getDailyDate() && daily !== yesterday) return badRequest("Invalid daily date");
      const round = Number(searchParams.get("round"));
      if (!Number.isInteger(round) || round < 0 || round >= DAILY_CHALLENGE_COUNT) {
        return badRequest("Invalid round");
      }
      return NextResponse.json(await pickDailyChart(daily, round));
    }

    const scenarioId = searchParams.get("scenario");
    if (scenarioId) {
      const scenario = SCENARIOS.find((s) => s.id === scenarioId);
      if (!scenario) return badRequest("Unknown scenario");
      return NextResponse.json(await pickScenarioChart(scenario));
    }

    const timeframe = searchParams.get("timeframe") as TimeFrame | null;
    if (timeframe && !VALID_TIMEFRAMES.includes(timeframe)) return badRequest("Invalid timeframe");

    const options = {
      visible: readCount(searchParams.get("visible"), 20, 80),
      hidden: readCount(searchParams.get("hidden"), 10, 40),
    };

    const symbol = searchParams.get("asset");
    if (!symbol) return NextResponse.json(await pickRandomChart(timeframe, options));

    const asset = findAsset(symbol);
    if (!asset) return badRequest("Unknown asset");
    return NextResponse.json(await pickChart(asset, timeframe, options));
  } catch (error) {
    console.error("Chart request failed:", error);
    return NextResponse.json(
      { error: "Could not load market data. Please try again." },
      { status: 502 },
    );
  }
}
