"use client";

import { useState, useCallback, useRef } from "react";
import type { ChartData } from "@/types/chart";

interface FetchChartParams {
  asset?: string;
  timeframe?: string;
  visible?: number;
  hidden?: number;
  /** Daily challenge date; the server then decides everything from it and the round */
  daily?: string;
  round?: number;
  /** Scenario id; the server picks a chart that fits it */
  scenario?: string;
}

function buildUrl(params: FetchChartParams = {}): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") searchParams.set(key, String(value));
  }
  const query = searchParams.toString();
  return `/api/charts${query ? `?${query}` : ""}`;
}

function isValidChart(data: unknown): data is ChartData {
  if (!data || typeof data !== "object") return false;
  const d = data as ChartData;
  return (
    d.asset != null &&
    Array.isArray(d.visibleCandles) &&
    d.visibleCandles.length > 0 &&
    Array.isArray(d.hiddenCandles) &&
    d.hiddenCandles.length > 0
  );
}

/** Any error it throws has a message for the player. */
async function requestChart(url: string): Promise<ChartData> {
  const res = await fetch(url).catch(() => {
    throw new Error("No connection. Check your internet and try again.");
  });
  const data = await res.json().catch(() => null);
  if (res.ok && isValidChart(data)) return data;
  throw new Error(data?.error ?? "Could not load a chart. Please try again.");
}

export function useChart() {
  const [chart, setChart] = useState<ChartData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prefetchRef = useRef<{ url: string; chart: Promise<ChartData | null> } | null>(null);
  const lastUrlRef = useRef(buildUrl());
  const requestRef = useRef(0);

  const fetchChart = useCallback(async (params?: FetchChartParams) => {
    const url = buildUrl(params);
    const request = ++requestRef.current;
    const prefetched = prefetchRef.current;
    prefetchRef.current = null;
    lastUrlRef.current = url;

    // Clear the old chart so that a failed request cannot bring it back
    setChart(null);
    setLoading(true);
    setError(null);

    try {
      // A prefetched chart only counts if it was for these same settings
      const ready = prefetched?.url === url ? await prefetched.chart : null;
      const data = ready ?? (await requestChart(url));
      if (request !== requestRef.current) return; // a newer request took over
      setChart(data);
    } catch (err) {
      if (request !== requestRef.current) return;
      setError(err instanceof Error ? err.message : "Unknown error");
    }
    setLoading(false);
  }, []);

  // Start loading the next chart in the background, with the current settings
  const prefetchNext = useCallback(() => {
    const url = lastUrlRef.current;
    prefetchRef.current = { url, chart: requestChart(url).catch(() => null) };
  }, []);

  return { chart, loading, error, fetchChart, prefetchNext };
}
