import { NextResponse } from "next/server";
import { fetchCandles } from "@/lib/data/chart-picker";
import { findAsset } from "@/lib/data/assets";
import type { Quote } from "@/types/chart";

export const dynamic = "force-dynamic";

const SYMBOLS = ["BTC", "ETH", "AAPL", "NVDA", "TSLA", "SOL", "SPY", "MSFT", "GOOGL", "AMZN", "META", "AMD"];
const SPARKLINE_DAYS = 20;

async function getQuote(symbol: string): Promise<Quote> {
  const asset = findAsset(symbol);
  if (!asset) throw new Error(`Unknown asset ${symbol}`);
  const candles = (await fetchCandles(asset, "1D")).slice(-SPARKLINE_DAYS);
  // Stocks change since the last close; crypto never closes, so use 24 hours
  const previous = asset.type === "crypto"
    ? (await fetchCandles(asset, "1h")).at(-25)?.close
    : candles.at(-2)?.close;
  const price = candles.at(-1)?.close;
  if (!price || !previous) throw new Error(`Not enough data for ${symbol}`);
  return {
    symbol,
    name: asset.name,
    price,
    change: ((price - previous) / previous) * 100,
    sparkline: candles.map((c) => c.close),
  };
}

export async function GET() {
  const results = await Promise.allSettled(SYMBOLS.map(getQuote));
  // Leave out what could not be loaded; never fill in made-up prices
  const quotes = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  return NextResponse.json({ quotes });
}
