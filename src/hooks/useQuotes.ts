"use client";

import { useEffect, useState } from "react";
import type { Quote } from "@/types/chart";

const REFRESH_MS = 5 * 60 * 1000;

/** Real market quotes. null while loading, empty when they are unavailable. */
export function useQuotes(): Quote[] | null {
  const [quotes, setQuotes] = useState<Quote[] | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch("/api/quotes");
        if (!res.ok) throw new Error("Quotes unavailable");
        const data: { quotes: Quote[] } = await res.json();
        if (active) setQuotes(data.quotes);
      } catch {
        if (active) setQuotes((current) => current ?? []);
      }
    };
    load();
    const interval = setInterval(load, REFRESH_MS);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  return quotes;
}
